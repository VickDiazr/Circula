import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ReservationStatus } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const COLOMBIA_OFFSET_HOURS = 5;

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async runScheduled(): Promise<void> {
    if (!this.config.schedulerEnabled) return;
    await this.runAll();
  }

  async runAll(now: Date = new Date()) {
    const results = { expiredPending: 0, expiredAccepted: 0, completed: 0, expiredSubscriptions: 0 };
    for (const [name, task] of [
      ['expiredPending', () => this.expirePending(now)],
      ['expiredAccepted', () => this.expireAccepted(now)],
      ['completed', () => this.completeFinished(now)],
      ['expiredSubscriptions', () => this.expireSubscriptions(now)],
    ] as const) {
      try {
        results[name] = await task();
      } catch (error) {
        this.logger.error(`La tarea ${name} falló: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return results;
  }

  async expirePending(now: Date = new Date()): Promise<number> {
    const rows = await this.prisma.reservation.updateManyAndReturn({
      where: { status: ReservationStatus.PENDING, expiresAt: { lt: now } },
      data: { status: ReservationStatus.EXPIRED },
      select: { id: true },
    });
    await this.afterExpiry(rows.map((row) => row.id), ReservationStatus.PENDING);
    return rows.length;
  }

  async expireAccepted(now: Date = new Date()): Promise<number> {
    const rows = await this.prisma.reservation.updateManyAndReturn({
      where: {
        status: ReservationStatus.ACCEPTED,
        expiresAt: { lt: now },
        payments: { none: { status: 'PENDING' } },
      },
      data: { status: ReservationStatus.EXPIRED },
      select: { id: true },
    });
    await this.afterExpiry(rows.map((row) => row.id), ReservationStatus.ACCEPTED);
    return rows.length;
  }

  async completeFinished(now: Date = new Date()): Promise<number> {
    const limit = new Date(now.getTime() - (24 + COLOMBIA_OFFSET_HOURS + this.config.autoCompleteAfterEndHours) * 3_600_000);
    const candidates = await this.prisma.reservation.findMany({
      where: {
        status: { in: [ReservationStatus.PAID, ReservationStatus.DELIVERED, ReservationStatus.RETURNED] },
        endDate: { lte: limit },
        reports: { none: { status: { in: ['OPEN', 'IN_REVIEW'] } } },
      },
      select: { id: true },
    });
    if (candidates.length === 0) return 0;

    const rows = await this.prisma.$queryRaw<{ id: number; from: ReservationStatus }[]>`
      UPDATE "reservation" AS r SET "status" = 'COMPLETED', "updated_at" = ${now}::timestamptz
      FROM (SELECT "id", "status" FROM "reservation" WHERE "id" = ANY(${candidates.map((c) => c.id)}::int[]) FOR UPDATE) AS old
      WHERE r."id" = old."id"
        AND r."status" IN ('PAID', 'DELIVERED', 'RETURNED')
        AND NOT EXISTS (SELECT 1 FROM "report" rp WHERE rp."reservation_id" = r."id" AND rp."status" IN ('OPEN', 'IN_REVIEW'))
      RETURNING r."id" AS "id", old."status"::text AS "from"`;
    for (const row of rows) {
      await this.audit.statusChange({ actorId: null, entity: 'reservation', entityId: row.id, from: row.from, to: ReservationStatus.COMPLETED });
    }
    return rows.length;
  }

  async expireSubscriptions(now: Date = new Date()): Promise<number> {
    const free = await this.prisma.plan.findUnique({ where: { code: 'FREE' } });
    if (!free) return 0;
    const rows = await this.prisma.$queryRaw<{ profileId: number; fromPlanId: number }[]>`
      UPDATE "business" AS b SET "plan_id" = ${free.id}::int, "plan_expires_at" = NULL
      FROM "plan" AS p
      WHERE b."plan_id" = p."id" AND p."price_monthly" > 0 AND b."plan_expires_at" IS NOT NULL AND b."plan_expires_at" < ${now}::timestamptz
      RETURNING b."profile_id" AS "profileId", p."id" AS "fromPlanId"`;
    for (const row of rows) {
      let paused = 0;
      if (free.maxActiveListings !== null) {
        const excess = await this.prisma.listing.findMany({
          where: { ownerId: row.profileId, status: 'ACTIVE' },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          skip: free.maxActiveListings,
          select: { id: true },
        });
        const updated = await this.prisma.listing.updateManyAndReturn({
          where: { id: { in: excess.map((listing) => listing.id) }, status: 'ACTIVE' },
          data: { status: 'PAUSED' },
          select: { id: true },
        });
        paused = updated.length;
        for (const listing of updated) {
          await this.audit.statusChange({ actorId: null, entity: 'listing', entityId: listing.id, from: 'ACTIVE', to: 'PAUSED' });
        }
      }
      await this.audit.log({
        actorId: null,
        action: 'SUBSCRIPTION_EXPIRED',
        entity: 'business',
        entityId: row.profileId,
        metadata: { fromPlanId: row.fromPlanId, toPlanId: free.id, pausedListings: paused },
      });
    }
    return rows.length;
  }

  private async afterExpiry(ids: number[], from: ReservationStatus): Promise<void> {
    if (ids.length === 0) return;
    const reservations = await this.prisma.reservation.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        listing: { select: { title: true, owner: { select: { email: true } } } },
        renter: { select: { profile: { select: { email: true } } } },
      },
    });
    for (const reservation of reservations) {
      await this.audit.statusChange({ actorId: null, entity: 'reservation', entityId: reservation.id, from, to: ReservationStatus.EXPIRED });
      await this.mail.reservationExpired(reservation.renter.profile.email, reservation.listing.title);
      await this.mail.reservationExpired(reservation.listing.owner.email, reservation.listing.title);
    }
  }
}
