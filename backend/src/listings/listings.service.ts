import { Injectable } from '@nestjs/common';
import { ListingStatus, Prisma, ReservationStatus, Role } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { Errors } from '../common/app-error.js';
import { AuthUser } from '../common/current-user.decorator.js';
import { BLOCKING_STATUSES } from '../common/reservation-status.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ImagesService, ProcessedImage } from '../storage/images.service.js';
import { StoragePort } from '../storage/storage.port.js';
import { CreateListingDto, ListListingsQueryDto } from './dto/listings.dto.js';
import { cardInclude, detailInclude, ListingDetailRecord, toCard, toDetail, toOwnCard } from './listings.view.js';

const MAX_IMAGES = 8;
const MAX_SEARCH_WORDS = 8;
const ACCENTED = 'áéíóúüñàèìòùÁÉÍÓÚÜÑÀÈÌÒÙ';
const PLAIN = 'aeiouunaeiouaeiouunaeiou';

function searchWords(q: string): string[] {
  return q
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(' ')
    .filter((word) => word !== '')
    .slice(0, MAX_SEARCH_WORDS)
    .map((word) => word.replace(/[\\%_]/g, '\\$&'));
}

@Injectable()
export class ListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StoragePort,
    private readonly images: ImagesService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  async search(query: ListListingsQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const words = query.q ? searchWords(query.q) : [];
    const matches =
      words.length > 0
        ? await this.prisma.$queryRaw<{ id: number }[]>(
            Prisma.sql`SELECT id FROM listing WHERE ${Prisma.join(
              words.map((word) => Prisma.sql`translate(lower(title), ${ACCENTED}, ${PLAIN}) LIKE ${`%${word}%`} ESCAPE '\\'`),
              ' AND ',
            )}`,
          )
        : null;
    const where: Prisma.ListingWhereInput = {
      status: ListingStatus.ACTIVE,
      ...(matches ? { id: { in: matches.map((row) => row.id) } } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.zoneId ? { zoneId: query.zoneId } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        include: cardInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.listing.count({ where }),
    ]);
    return { items: await Promise.all(rows.map((row) => toCard(row, this.storage))), page, pageSize, total };
  }

  async get(id: number, user: AuthUser) {
    const listing = await this.prisma.listing.findUnique({ where: { id }, include: detailInclude });
    if (!listing) throw Errors.notFound();
    const isOwner = listing.ownerId === user.id;
    if (!isOwner && (listing.status === ListingStatus.DELETED || listing.status === ListingStatus.WITHDRAWN)) throw Errors.notFound();
    return this.detail(listing, isOwner);
  }

  async create(user: AuthUser, dto: CreateListingDto, files: Express.Multer.File[] = []) {
    if (user.role !== Role.PERSON && user.role !== Role.BUSINESS) throw Errors.forbidden();
    if (files.length < 1 || files.length > MAX_IMAGES) {
      throw Errors.validation(undefined, { fields: { images: [`Debes enviar entre 1 y ${MAX_IMAGES} fotos.`] } });
    }
    const [category, zone] = await Promise.all([
      this.prisma.category.findUnique({ where: { id: dto.categoryId }, select: { id: true } }),
      this.prisma.zone.findUnique({ where: { id: dto.zoneId }, select: { id: true } }),
    ]);
    const fields: Record<string, string[]> = {};
    if (!category) fields['categoryId'] = ['La categoría no existe.'];
    if (!zone) fields['zoneId'] = ['La zona no existe.'];
    if (Object.keys(fields).length > 0) throw Errors.validation(undefined, { fields });

    const processed: ProcessedImage[] = await Promise.all(files.map((file) => this.images.process(file.buffer)));

    const listing = await this.prisma.$transaction(async (tx) => {
      await this.assertWithinPlan(tx, user.id);
      return tx.listing.create({
        data: {
          ownerId: user.id,
          categoryId: dto.categoryId,
          zoneId: dto.zoneId,
          title: dto.title,
          description: dto.description,
          pricePerDay: dto.pricePerDay,
          pickupAddress: dto.pickupAddress,
        },
      });
    });

    const uploaded: string[] = [];
    try {
      for (const image of processed) {
        const key = this.images.keyFor('listings', listing.id, image.extension);
        await this.storage.put(key, image.buffer, image.contentType);
        uploaded.push(key);
      }
      await this.prisma.listingImage.createMany({
        data: uploaded.map((objectKey, sortOrder) => ({ listingId: listing.id, objectKey, sortOrder })),
      });
    } catch (error) {
      await Promise.allSettled(uploaded.map((key) => this.storage.delete(key)));
      await this.prisma.listing.delete({ where: { id: listing.id } }).catch(() => undefined);
      throw error;
    }

    await this.audit.statusChange({ actorId: user.id, entity: 'listing', entityId: listing.id, from: null, to: ListingStatus.ACTIVE });
    return this.detail(await this.load(listing.id), true);
  }

  async mine(user: AuthUser) {
    const rows = await this.prisma.listing.findMany({
      where: { ownerId: user.id, status: { not: ListingStatus.DELETED } },
      include: cardInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return Promise.all(rows.map((row) => toOwnCard(row, this.storage)));
  }

  async pause(id: number, user: AuthUser) {
    await this.ownedListing(id, user);
    const result = await this.prisma.listing.updateMany({
      where: { id, status: ListingStatus.ACTIVE },
      data: { status: ListingStatus.PAUSED },
    });
    if (result.count !== 1) throw Errors.invalidStatus('Solo se puede pausar una publicación activa.');
    await this.audit.statusChange({ actorId: user.id, entity: 'listing', entityId: id, from: ListingStatus.ACTIVE, to: ListingStatus.PAUSED });
    return this.detail(await this.load(id), true);
  }

  async activate(id: number, user: AuthUser) {
    const current = await this.ownedListing(id, user);
    if (current.status !== ListingStatus.PAUSED) throw Errors.invalidStatus('Solo se puede activar una publicación pausada.');
    await this.prisma.$transaction(async (tx) => {
      await this.assertWithinPlan(tx, user.id);
      const result = await tx.listing.updateMany({
        where: { id, status: ListingStatus.PAUSED },
        data: { status: ListingStatus.ACTIVE },
      });
      if (result.count !== 1) throw Errors.invalidStatus('Solo se puede activar una publicación pausada.');
    });
    await this.audit.statusChange({ actorId: user.id, entity: 'listing', entityId: id, from: ListingStatus.PAUSED, to: ListingStatus.ACTIVE });
    return this.detail(await this.load(id), true);
  }

  async remove(id: number, user: AuthUser): Promise<void> {
    const listing = await this.ownedListing(id, user);
    if (listing.status === ListingStatus.DELETED) throw Errors.notFound();

    const rejected = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "listing" WHERE "id" = ${id} FOR UPDATE`;
      const active = await tx.reservation.count({ where: { listingId: id, status: { in: BLOCKING_STATUSES } } });
      if (active > 0) throw Errors.activeRental('La publicación tiene reservas en curso. Finalízalas antes de eliminarla.');
      await tx.listing.update({ where: { id }, data: { status: ListingStatus.DELETED } });
      return tx.reservation.updateManyAndReturn({
        where: { listingId: id, status: ReservationStatus.PENDING },
        data: { status: ReservationStatus.REJECTED },
        select: { id: true, renter: { select: { profile: { select: { email: true } } } } },
      });
    });

    await this.audit.statusChange({ actorId: user.id, entity: 'listing', entityId: id, from: listing.status, to: ListingStatus.DELETED });
    for (const reservation of rejected) {
      await this.audit.statusChange({
        actorId: user.id,
        entity: 'reservation',
        entityId: reservation.id,
        from: ReservationStatus.PENDING,
        to: ReservationStatus.REJECTED,
      });
      await this.mail.reservationReplied(reservation.renter.profile.email, listing.title, false);
    }
  }

  private async ownedListing(id: number, user: AuthUser) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw Errors.notFound();
    if (listing.ownerId !== user.id) {
      if (listing.status === ListingStatus.DELETED || listing.status === ListingStatus.WITHDRAWN) throw Errors.notFound();
      throw Errors.forbidden('Solo el dueño puede modificar la publicación.');
    }
    return listing;
  }

  private load(id: number) {
    return this.prisma.listing.findUniqueOrThrow({ where: { id }, include: detailInclude });
  }

  private async detail(listing: ListingDetailRecord, includeAddress: boolean) {
    const busy = await this.prisma.reservation.findMany({
      where: { listingId: listing.id, status: { in: BLOCKING_STATUSES } },
      select: { startDate: true, endDate: true },
      orderBy: { startDate: 'asc' },
    });
    return toDetail(listing, busy, includeAddress, this.storage);
  }

  private async assertWithinPlan(tx: Prisma.TransactionClient, ownerId: number): Promise<void> {
    await tx.$queryRaw`SELECT "id" FROM "profile" WHERE "id" = ${ownerId} FOR UPDATE`;
    const owner = await tx.profile.findUniqueOrThrow({
      where: { id: ownerId },
      select: { role: true, business: { select: { plan: { select: { maxActiveListings: true } } } } },
    });
    const limit = owner.role === Role.PERSON ? 1 : (owner.business?.plan.maxActiveListings ?? null);
    if (limit === null) return;
    const active = await tx.listing.count({ where: { ownerId, status: ListingStatus.ACTIVE } });
    if (active >= limit) {
      throw Errors.planLimit(
        owner.role === Role.PERSON
          ? 'Una persona puede tener una sola publicación activa.'
          : `Tu plan permite ${limit} publicaciones activas. Cambia de plan o pausa otra publicación.`,
      );
    }
  }
}

