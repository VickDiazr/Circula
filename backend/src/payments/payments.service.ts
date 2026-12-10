import { Inject, Injectable, Logger } from '@nestjs/common';
import { Payment, PaymentPurpose, PaymentStatus, Prisma, ReservationStatus } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { Errors } from '../common/app-error.js';
import { AuthUser } from '../common/current-user.decorator.js';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { reservationInclude, toReservationView } from '../reservations/reservation.view.js';
import { StoragePort } from '../storage/storage.port.js';
import { GatewayStatus, PaymentGatewayPort, SimulateResult } from './payment-gateway.port.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TERMINAL: PaymentStatus[] = [PaymentStatus.APPROVED, PaymentStatus.DECLINED, PaymentStatus.REFUNDED];

export interface SettleOutcome {
  kind: 'NOOP' | 'APPROVED' | 'DECLINED' | 'REFUNDED';
  paymentId: number;
  purpose: PaymentPurpose;
  reservationId: number | null;
  businessId: number | null;
  planId: number | null;
  gatewayRef: string | null;
  reservationFrom: ReservationStatus | null;
  reverted: boolean;
}

export interface PaymentResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface NewPayment {
  purpose: PaymentPurpose;
  reservationId?: number;
  businessId?: number;
  planId?: number;
  amount: number;
  key: string;
  simulate: SimulateResult;
}

export const paymentView = (payment: Pick<Payment, 'id' | 'status' | 'amount'>) => ({
  id: payment.id,
  status: payment.status,
  amount: payment.amount,
});

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGatewayPort,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly storage: StoragePort,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  assertKey(key: string | undefined): string {
    if (!key || !UUID_V4.test(key)) {
      throw Errors.validation(undefined, { fields: { 'Idempotency-Key': ['Debe ser un UUID v4 en la cabecera Idempotency-Key.'] } });
    }
    return key.toLowerCase();
  }

  async payReservation(user: AuthUser, reservationId: number, rawKey: string | undefined, simulate: SimulateResult): Promise<PaymentResponse> {
    const key = this.assertKey(rawKey);
    const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey: key } });
    if (existing) return this.replayReservation(existing, user, reservationId, simulate);

    const reservation = await this.prisma.reservation.findUnique({ where: { id: reservationId }, select: { renterId: true, totalAmount: true } });
    if (!reservation) throw Errors.notFound();
    if (reservation.renterId !== user.id) throw Errors.forbidden('Solo quien alquila puede pagar la reserva.');

    let prepared: { payment: Payment; settled: SettleOutcome | null };
    try {
      prepared = await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "reservation" WHERE "id" = ${reservationId} FOR UPDATE`;
          const current = await tx.reservation.findUniqueOrThrow({ where: { id: reservationId } });
          const now = new Date();
          const payable =
            (current.status === ReservationStatus.ACCEPTED && (current.expiresAt === null || current.expiresAt > now)) ||
            current.status === ReservationStatus.PAYMENT_PENDING;
          if (!payable) throw Errors.invalidStatus('La reserva no está lista para pagarse o ya venció.');

          if (current.status === ReservationStatus.PAYMENT_PENDING) {
            const pending = await tx.payment.findMany({ where: { reservationId, status: PaymentStatus.PENDING }, orderBy: { id: 'asc' } });
            for (const old of pending) {
              const remote = await this.safeStatus(String(old.id));
              if (remote.status === 'APPROVED') {
                const settled = await this.applyInTx(tx, old.id, 'APPROVED', remote.gatewayRef, now);
                return { payment: await tx.payment.findUniqueOrThrow({ where: { id: old.id } }), settled };
              }
              await tx.payment.update({ where: { id: old.id }, data: { status: PaymentStatus.TIMEOUT } });
            }
          }
          const payment = await this.createPending(tx, {
            purpose: PaymentPurpose.RESERVATION,
            reservationId,
            amount: current.totalAmount,
            key,
            simulate,
          });
          return { payment, settled: null };
        },
        { timeout: this.config.paymentGatewayTimeoutMs + 10_000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const raced = await this.prisma.payment.findUnique({ where: { idempotencyKey: key } });
        if (raced) return this.replayReservation(raced, user, reservationId, simulate);
      }
      throw error;
    }

    if (prepared.settled) {
      await this.afterSettle(prepared.settled, user.id);
    } else {
      await this.charge(prepared.payment, simulate, user.id);
    }
    return this.reservationResponse(prepared.payment.id, user);
  }

  async handleWebhook(reference: string, status: 'APPROVED' | 'DECLINED', gatewayRef: string | undefined): Promise<void> {
    if (!/^\d{1,10}$/.test(reference)) throw Errors.notFound();
    const payment = await this.prisma.payment.findUnique({ where: { id: Number(reference) } });
    if (!payment) throw Errors.notFound();
    if (TERMINAL.includes(payment.status)) return;
    if (status === 'APPROVED' && !gatewayRef) {
      throw Errors.validation(undefined, { fields: { gatewayRef: ['Es obligatorio cuando el pago se aprueba.'] } });
    }
    try {
      await this.settle(payment.id, status, gatewayRef ?? null, null);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw Errors.validation(undefined, { fields: { gatewayRef: ['La referencia de la pasarela ya se usó en otro pago.'] } });
      }
      throw error;
    }
  }

  async createPending(tx: Prisma.TransactionClient, data: NewPayment): Promise<Payment> {
    const payment = await tx.payment.create({
      data: {
        purpose: data.purpose,
        reservationId: data.reservationId ?? null,
        businessId: data.businessId ?? null,
        planId: data.planId ?? null,
        amount: data.amount,
        idempotencyKey: data.key,
        status: PaymentStatus.PENDING,
      },
    });
    await tx.eventLog.create({
      data: {
        actorId: data.businessId ?? null,
        action: 'PAYMENT_CREATED',
        entity: 'payment',
        entityId: payment.id,
        metadata: { simulateResult: data.simulate, purpose: data.purpose },
      },
    });
    return payment;
  }

  async simulateOf(paymentId: number): Promise<SimulateResult | null> {
    const event = await this.prisma.eventLog.findFirst({ where: { entity: 'payment', entityId: paymentId, action: 'PAYMENT_CREATED' } });
    const value = (event?.metadata as { simulateResult?: SimulateResult } | null)?.simulateResult;
    return value ?? null;
  }

  async charge(payment: Payment, simulate: SimulateResult, actorId: number | null): Promise<void> {
    const result = await this.withTimeout(
      this.gateway.charge({ reference: String(payment.id), amount: payment.amount, simulateResult: simulate }).catch(() => null),
    );
    if (!result) {
      await this.markNoResponse(payment, actorId);
      return;
    }
    await this.settle(payment.id, result.status, result.gatewayRef, actorId);
  }

  async settle(paymentId: number, status: 'APPROVED' | 'DECLINED', gatewayRef: string | null, actorId: number | null): Promise<SettleOutcome> {
    const outcome = await this.prisma.$transaction((tx) => this.applyInTx(tx, paymentId, status, gatewayRef, new Date()));
    await this.afterSettle(outcome, actorId);
    return outcome;
  }

  async applyInTx(
    tx: Prisma.TransactionClient,
    paymentId: number,
    status: 'APPROVED' | 'DECLINED',
    gatewayRef: string | null,
    now: Date,
  ): Promise<SettleOutcome> {
    const head = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (head.purpose === PaymentPurpose.RESERVATION) {
      await tx.$queryRaw`SELECT "id" FROM "reservation" WHERE "id" = ${head.reservationId} FOR UPDATE`;
    } else {
      await tx.$queryRaw`SELECT "id" FROM "profile" WHERE "id" = ${head.businessId} FOR UPDATE`;
    }
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const base: SettleOutcome = {
      kind: 'NOOP',
      paymentId,
      purpose: payment.purpose,
      reservationId: payment.reservationId,
      businessId: payment.businessId,
      planId: payment.planId,
      gatewayRef: gatewayRef ?? payment.gatewayRef,
      reservationFrom: null,
      reverted: false,
    };
    if (TERMINAL.includes(payment.status)) return base;

    if (payment.purpose === PaymentPurpose.RESERVATION) {
      const reservation = await tx.reservation.findUniqueOrThrow({ where: { id: payment.reservationId! } });
      if (status === 'APPROVED') {
        const other = await tx.payment.count({
          where: { reservationId: reservation.id, status: PaymentStatus.APPROVED, id: { not: paymentId } },
        });
        const open = reservation.status === ReservationStatus.ACCEPTED || reservation.status === ReservationStatus.PAYMENT_PENDING;
        if (other === 0 && open) {
          await tx.payment.update({ where: { id: paymentId }, data: { status: PaymentStatus.APPROVED, gatewayRef } });
          await tx.reservation.update({ where: { id: reservation.id }, data: { status: ReservationStatus.PAID, expiresAt: null } });
          return { ...base, kind: 'APPROVED', reservationFrom: reservation.status };
        }
        await tx.payment.update({ where: { id: paymentId }, data: { status: PaymentStatus.REFUNDED, gatewayRef } });
        return { ...base, kind: 'REFUNDED' };
      }
      await tx.payment.update({ where: { id: paymentId }, data: { status: PaymentStatus.DECLINED, gatewayRef } });
      let reverted = false;
      if (reservation.status === ReservationStatus.PAYMENT_PENDING) {
        const stillPending = await tx.payment.count({
          where: { reservationId: reservation.id, status: PaymentStatus.PENDING, id: { not: paymentId } },
        });
        if (stillPending === 0) {
          await tx.reservation.update({
            where: { id: reservation.id },
            data: { status: ReservationStatus.ACCEPTED, expiresAt: new Date(now.getTime() + this.config.paymentTtlHours * 3_600_000) },
          });
          reverted = true;
        }
      }
      return { ...base, kind: 'DECLINED', reverted };
    }

    if (status === 'APPROVED') {
      const business = await tx.business.findUniqueOrThrow({ where: { profileId: payment.businessId! } });
      const period = this.config.subscriptionPeriodDays * 86_400_000;
      const renewing = business.planId === payment.planId && business.planExpiresAt !== null && business.planExpiresAt > now;
      const expiresAt = new Date((renewing ? business.planExpiresAt!.getTime() : now.getTime()) + period);
      await tx.payment.update({ where: { id: paymentId }, data: { status: PaymentStatus.APPROVED, gatewayRef } });
      await tx.business.update({ where: { profileId: business.profileId }, data: { planId: payment.planId!, planExpiresAt: expiresAt } });
      return { ...base, kind: 'APPROVED' };
    }
    await tx.payment.update({ where: { id: paymentId }, data: { status: PaymentStatus.DECLINED, gatewayRef } });
    return { ...base, kind: 'DECLINED' };
  }

  async afterSettle(outcome: SettleOutcome, actorId: number | null): Promise<void> {
    if (outcome.kind === 'NOOP') return;
    await this.audit.log({
      actorId,
      action: `PAYMENT_${outcome.kind}`,
      entity: 'payment',
      entityId: outcome.paymentId,
      metadata: { purpose: outcome.purpose },
    });

    if (outcome.kind === 'REFUNDED' && outcome.gatewayRef) {
      try {
        await this.gateway.refund(outcome.gatewayRef);
      } catch (error) {
        this.logger.error(`No se pudo reembolsar el pago ${outcome.paymentId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (outcome.purpose === PaymentPurpose.SUBSCRIPTION) {
      if (outcome.kind === 'APPROVED') {
        await this.audit.log({
          actorId,
          action: 'SUBSCRIPTION_ACTIVATED',
          entity: 'business',
          entityId: outcome.businessId,
          metadata: { planId: outcome.planId },
        });
      }
      return;
    }

    const reservationId = outcome.reservationId!;
    if (outcome.kind === 'APPROVED') {
      await this.audit.statusChange({ actorId, entity: 'reservation', entityId: reservationId, from: outcome.reservationFrom, to: ReservationStatus.PAID });
      const reservation = await this.prisma.reservation.findUniqueOrThrow({
        where: { id: reservationId },
        select: { listing: { select: { title: true, owner: { select: { email: true } } } }, renter: { select: { profile: { select: { email: true } } } } },
      });
      await this.mail.paymentConfirmed(reservation.renter.profile.email, reservation.listing.title);
      await this.mail.paymentConfirmed(reservation.listing.owner.email, reservation.listing.title);
    } else if (outcome.kind === 'DECLINED' && outcome.reverted) {
      await this.audit.statusChange({
        actorId,
        entity: 'reservation',
        entityId: reservationId,
        from: ReservationStatus.PAYMENT_PENDING,
        to: ReservationStatus.ACCEPTED,
      });
    }
  }

  async reservationResponse(paymentId: number, user: AuthUser): Promise<PaymentResponse> {
    const payment = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (payment.status === PaymentStatus.DECLINED) throw Errors.paymentFailed();
    if (payment.status === PaymentStatus.REFUNDED) throw Errors.invalidStatus('La reserva ya tiene un pago aprobado.');
    const reservation = await this.prisma.reservation.findUniqueOrThrow({ where: { id: payment.reservationId! }, include: reservationInclude });
    return {
      status: payment.status === PaymentStatus.APPROVED ? 200 : 202,
      body: { payment: paymentView(payment), reservation: await toReservationView(reservation, user.id, this.storage) },
    };
  }

  private async replayReservation(existing: Payment, user: AuthUser, reservationId: number, simulate: SimulateResult): Promise<PaymentResponse> {
    const stored = await this.simulateOf(existing.id);
    if (existing.purpose !== PaymentPurpose.RESERVATION || existing.reservationId !== reservationId || stored !== simulate) {
      throw Errors.idempotencyConflict();
    }
    const reservation = await this.prisma.reservation.findUniqueOrThrow({ where: { id: reservationId }, select: { renterId: true } });
    if (reservation.renterId !== user.id) throw Errors.forbidden('Solo quien alquila puede pagar la reserva.');
    return this.reservationResponse(existing.id, user);
  }

  private async markNoResponse(payment: Payment, actorId: number | null): Promise<void> {
    if (payment.purpose !== PaymentPurpose.RESERVATION) return;
    const moved = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "reservation" WHERE "id" = ${payment.reservationId} FOR UPDATE`;
      const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      if (current.status !== PaymentStatus.PENDING) return false;
      const result = await tx.reservation.updateMany({
        where: { id: payment.reservationId!, status: ReservationStatus.ACCEPTED },
        data: { status: ReservationStatus.PAYMENT_PENDING, expiresAt: null },
      });
      return result.count === 1;
    });
    if (moved) {
      await this.audit.statusChange({
        actorId,
        entity: 'reservation',
        entityId: payment.reservationId!,
        from: ReservationStatus.ACCEPTED,
        to: ReservationStatus.PAYMENT_PENDING,
      });
    }
  }

  private async safeStatus(reference: string): Promise<GatewayStatus> {
    const result = await this.withTimeout(this.gateway.getStatus(reference).catch(() => null));
    return result ?? { status: 'PENDING', gatewayRef: null };
  }

  private async withTimeout<T>(work: Promise<T>): Promise<T | null> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        work,
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), this.config.paymentGatewayTimeoutMs);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
}

