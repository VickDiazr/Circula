import { Injectable } from '@nestjs/common';
import { Payment, PaymentPurpose, PaymentStatus, Prisma, Role } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { Errors } from '../common/app-error.js';
import { AuthUser } from '../common/current-user.decorator.js';
import { toColombiaIsoOrNull } from '../common/dates.js';
import { PaymentResponse, PaymentsService, paymentView } from '../payments/payments.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChangePlanDto } from './dto/subscriptions.dto.js';

const planView = (plan: { id: number; code: string; name: string; priceMonthly: number; maxActiveListings: number | null }) => ({
  id: plan.id,
  code: plan.code,
  name: plan.name,
  priceMonthly: plan.priceMonthly,
  maxActiveListings: plan.maxActiveListings,
});

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
  ) {}

  async current(user: AuthUser) {
    this.assertBusiness(user);
    return this.view(user.id);
  }

  async change(user: AuthUser, rawKey: string | undefined, dto: ChangePlanDto): Promise<PaymentResponse> {
    this.assertBusiness(user);
    const key = this.payments.assertKey(rawKey);
    const plan = await this.prisma.plan.findUnique({ where: { id: dto.planId } });
    if (!plan) throw Errors.validation(undefined, { fields: { planId: ['El plan no existe.'] } });
    const paid = plan.priceMonthly > 0;
    if (paid && !dto.simulateResult) {
      throw Errors.validation(undefined, { fields: { simulateResult: ['Es obligatorio para un plan de pago.'] } });
    }

    if (paid) {
      const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey: key } });
      if (existing) return this.replay(existing, user, plan.id, dto.simulateResult!);
    }

    const active = await this.prisma.listing.count({ where: { ownerId: user.id, status: 'ACTIVE' } });
    if (plan.maxActiveListings !== null && active > plan.maxActiveListings) {
      throw Errors.planLimit(`Tienes ${active} publicaciones activas y el plan ${plan.name} permite ${plan.maxActiveListings}. Pausa o elimina algunas primero.`);
    }

    if (!paid) {
      const before = await this.prisma.business.findUniqueOrThrow({ where: { profileId: user.id }, select: { planId: true } });
      await this.prisma.business.update({ where: { profileId: user.id }, data: { planId: plan.id, planExpiresAt: null } });
      await this.audit.log({
        actorId: user.id,
        action: 'SUBSCRIPTION_CHANGED',
        entity: 'business',
        entityId: user.id,
        metadata: { fromPlanId: before.planId, toPlanId: plan.id },
      });
      return { status: 200, body: { payment: null, subscription: await this.view(user.id) } };
    }

    let payment: Payment;
    try {
      payment = await this.prisma.$transaction((tx) =>
        this.payments.createPending(tx, {
          purpose: PaymentPurpose.SUBSCRIPTION,
          businessId: user.id,
          planId: plan.id,
          amount: plan.priceMonthly,
          key,
          simulate: dto.simulateResult!,
        }),
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const raced = await this.prisma.payment.findUnique({ where: { idempotencyKey: key } });
        if (raced) return this.replay(raced, user, plan.id, dto.simulateResult!);
      }
      throw error;
    }
    await this.payments.charge(payment, dto.simulateResult!, user.id);
    return this.respond(payment.id, user);
  }

  private async replay(existing: Payment, user: AuthUser, planId: number, simulate: 'APPROVE' | 'FAIL' | 'TIMEOUT'): Promise<PaymentResponse> {
    const stored = await this.payments.simulateOf(existing.id);
    if (existing.purpose !== PaymentPurpose.SUBSCRIPTION || existing.businessId !== user.id || existing.planId !== planId || stored !== simulate) {
      throw Errors.idempotencyConflict();
    }
    return this.respond(existing.id, user);
  }

  private async respond(paymentId: number, user: AuthUser): Promise<PaymentResponse> {
    const payment = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (payment.status === PaymentStatus.DECLINED) throw Errors.paymentFailed();
    if (payment.status === PaymentStatus.REFUNDED) throw Errors.invalidStatus('El pago ya no es aplicable.');
    return {
      status: payment.status === PaymentStatus.APPROVED ? 200 : 202,
      body: { payment: paymentView(payment), subscription: await this.view(user.id) },
    };
  }

  private async view(profileId: number) {
    const [business, activeListings] = await Promise.all([
      this.prisma.business.findUniqueOrThrow({ where: { profileId }, include: { plan: true } }),
      this.prisma.listing.count({ where: { ownerId: profileId, status: 'ACTIVE' } }),
    ]);
    return { plan: planView(business.plan), expiresAt: toColombiaIsoOrNull(business.planExpiresAt), activeListings };
  }

  private assertBusiness(user: AuthUser): void {
    if (user.role !== Role.BUSINESS) throw Errors.forbidden('Solo las empresas tienen suscripción.');
  }
}
