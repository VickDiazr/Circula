import { Inject, Injectable } from '@nestjs/common';
import { ListingStatus, Prisma, ReservationStatus, Role } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { Errors } from '../common/app-error.js';
import { AuthUser } from '../common/current-user.decorator.js';
import { isPastDateInColombia, parseDateOnly } from '../common/dates.js';
import { BLOCKING_STATUSES } from '../common/reservation-status.js';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StoragePort } from '../storage/storage.port.js';
import { computeAmounts } from './amounts.js';
import { CreateReservationDto, ListReservationsQueryDto, ReplyReservationDto } from './dto/reservations.dto.js';
import { ReservationRecord, reservationInclude, toReservationView } from './reservation.view.js';

type Party = 'renter' | 'owner';

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StoragePort,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async create(user: AuthUser, dto: CreateReservationDto) {
    if (user.role !== Role.PERSON) throw Errors.forbidden('Solo las personas pueden solicitar un alquiler.');

    const fields: Record<string, string[]> = {};
    let startDate = new Date(0);
    let endDate = new Date(0);
    try {
      startDate = parseDateOnly(dto.startDate);
    } catch {
      fields['startDate'] = ['La fecha de inicio no es válida.'];
    }
    try {
      endDate = parseDateOnly(dto.endDate);
    } catch {
      fields['endDate'] = ['La fecha de fin no es válida.'];
    }
    if (!fields['startDate'] && isPastDateInColombia(dto.startDate)) fields['startDate'] = ['La fecha de inicio no puede ser pasada.'];
    if (!fields['startDate'] && !fields['endDate'] && endDate < startDate) fields['endDate'] = ['La fecha de fin no puede ser anterior a la de inicio.'];
    if (Object.keys(fields).length > 0) throw Errors.validation(undefined, { fields });

    const listing = await this.prisma.listing.findUnique({ where: { id: dto.listingId }, include: { owner: true } });
    if (!listing || listing.status === ListingStatus.DELETED || listing.status === ListingStatus.WITHDRAWN) throw Errors.notFound();
    if (listing.ownerId === user.id) throw Errors.forbidden('No puedes solicitar tu propia publicación.');
    if (listing.status === ListingStatus.PAUSED) throw Errors.listingPaused();

    const clash = await this.prisma.reservation.count({
      where: { listingId: listing.id, status: { in: BLOCKING_STATUSES }, startDate: { lte: endDate }, endDate: { gte: startDate } },
    });
    if (clash > 0) throw Errors.datesTaken();

    const amounts = computeAmounts(
      { pricePerDay: listing.pricePerDay, startDate, endDate, deliveryMethod: dto.deliveryMethod, ownerRole: listing.owner.role },
      this.config,
    );
    const created = await this.prisma.reservation.create({
      data: {
        listingId: listing.id,
        renterId: user.id,
        status: ReservationStatus.PENDING,
        startDate,
        endDate,
        deliveryMethod: dto.deliveryMethod,
        pricePerDay: amounts.pricePerDay,
        rentalAmount: amounts.rentalAmount,
        commissionAmount: amounts.commissionAmount,
        serviceFee: amounts.serviceFee,
        shippingCost: amounts.shippingCost,
        policyCost: amounts.policyCost,
        totalAmount: amounts.totalAmount,
        expiresAt: new Date(Date.now() + this.config.pendingTtlHours * 3_600_000),
      },
      include: reservationInclude,
    });

    await this.audit.statusChange({ actorId: user.id, entity: 'reservation', entityId: created.id, from: null, to: ReservationStatus.PENDING });
    await this.mail.reservationReceived(listing.owner.email, listing.title, dto.startDate, dto.endDate);
    return toReservationView(created, user.id, this.storage);
  }

  async list(user: AuthUser, query: ListReservationsQueryDto) {
    const where: Prisma.ReservationWhereInput = {
      ...(query.as === 'renter' ? { renterId: user.id } : { listing: { ownerId: user.id } }),
      ...(query.status ? { status: query.status } : {}),
    };
    const rows = await this.prisma.reservation.findMany({
      where,
      include: reservationInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return Promise.all(rows.map((row) => toReservationView(row, user.id, this.storage)));
  }

  async get(id: number, user: AuthUser) {
    const reservation = await this.load(id);
    this.partyOf(reservation, user, true);
    return toReservationView(reservation, user.id, this.storage);
  }

  async reply(id: number, user: AuthUser, dto: ReplyReservationDto) {
    const before = await this.load(id);
    this.partyOf(before, user, false, 'owner');
    const accept = dto.decision === 'ACCEPT';
    const now = new Date();
    const to = accept ? ReservationStatus.ACCEPTED : ReservationStatus.REJECTED;

    const result = await this.prisma.reservation.updateMany({
      where: { id, status: ReservationStatus.PENDING, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      data: {
        status: to,
        expiresAt: accept ? new Date(now.getTime() + this.config.paymentTtlHours * 3_600_000) : null,
      },
    });
    if (result.count !== 1) throw Errors.invalidStatus('Solo se puede responder una solicitud pendiente y vigente.');

    await this.audit.statusChange({ actorId: user.id, entity: 'reservation', entityId: id, from: ReservationStatus.PENDING, to });
    await this.mail.reservationReplied(before.renter.profile.email, before.listing.title, accept);
    return toReservationView(await this.load(id), user.id, this.storage);
  }

  cancel(id: number, user: AuthUser) {
    return this.transition(id, user, 'renter', [ReservationStatus.PENDING, ReservationStatus.ACCEPTED], ReservationStatus.CANCELLED, {});
  }

  confirmDelivery(id: number, user: AuthUser) {
    return this.transition(id, user, 'renter', [ReservationStatus.PAID], ReservationStatus.DELIVERED, { deliveredAt: new Date() });
  }

  confirmReturn(id: number, user: AuthUser) {
    return this.transition(id, user, 'owner', [ReservationStatus.DELIVERED], ReservationStatus.RETURNED, { returnedAt: new Date() });
  }

  private async transition(
    id: number,
    user: AuthUser,
    party: Party,
    from: ReservationStatus[],
    to: ReservationStatus,
    extra: Prisma.ReservationUpdateManyMutationInput,
  ) {
    const before = await this.load(id);
    this.partyOf(before, user, false, party);
    const updated = await this.prisma.reservation.updateManyAndReturn({
      where: { id, status: { in: from } },
      data: { status: to, ...extra },
      select: { id: true },
    });
    if (updated.length !== 1) throw Errors.invalidStatus();
    await this.audit.statusChange({ actorId: user.id, entity: 'reservation', entityId: id, from: before.status, to });
    return toReservationView(await this.load(id), user.id, this.storage);
  }

  private async load(id: number): Promise<ReservationRecord> {
    const reservation = await this.prisma.reservation.findUnique({ where: { id }, include: reservationInclude });
    if (!reservation) throw Errors.notFound();
    return reservation;
  }

  private partyOf(reservation: ReservationRecord, user: AuthUser, either: boolean, required?: Party): Party {
    const party: Party | null =
      reservation.renterId === user.id ? 'renter' : reservation.listing.ownerId === user.id ? 'owner' : null;
    if (!party || (!either && party !== required)) throw Errors.forbidden();
    return party;
  }
}
