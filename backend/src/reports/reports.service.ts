import { Injectable } from '@nestjs/common';
import { ReportStatus, ReservationStatus } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { Errors } from '../common/app-error.js';
import { AuthUser } from '../common/current-user.decorator.js';
import { colombiaDayEnded, toColombiaIso } from '../common/dates.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ImagesService, ProcessedImage } from '../storage/images.service.js';
import { StoragePort } from '../storage/storage.port.js';
import { CreateReportDto } from './dto/reports.dto.js';

type ReportType = CreateReportDto['type'];

const MAX_IMAGES = 8;

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StoragePort,
    private readonly images: ImagesService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  async create(user: AuthUser, reservationId: number, dto: CreateReportDto, files: Express.Multer.File[] = []) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { listing: { include: { owner: true } }, renter: { include: { profile: true } } },
    });
    if (!reservation) throw Errors.notFound();

    const isOwner = reservation.listing.ownerId === user.id;
    const isRenter = reservation.renterId === user.id;
    if (!isOwner && !isRenter) throw Errors.forbidden();
    const ownerTypes: ReportType[] = ['DAMAGE', 'NOT_RETURNED'];
    if (ownerTypes.includes(dto.type) !== isOwner) throw Errors.forbidden('Ese tipo de reporte no le corresponde a tu rol en la reserva.');

    if (files.length > MAX_IMAGES) {
      throw Errors.validation(undefined, { fields: { images: [`Puedes enviar hasta ${MAX_IMAGES} fotos.`] } });
    }

    const now = new Date();
    const status = reservation.status;
    const allowed: Record<ReportType, boolean> = {
      DAMAGE: status === ReservationStatus.RETURNED,
      NOT_RETURNED:
        (status === ReservationStatus.PAID || status === ReservationStatus.DELIVERED) && colombiaDayEnded(reservation.endDate, now),
      NOT_DELIVERED: status === ReservationStatus.PAID && colombiaDayEnded(reservation.startDate, now),
      NOT_AS_DESCRIBED: status === ReservationStatus.DELIVERED,
    };
    if (!allowed[dto.type]) throw Errors.invalidStatus('La reserva no está en un estado que permita este reporte.');

    const processed: ProcessedImage[] = await Promise.all(files.map((file) => this.images.process(file.buffer)));
    const reported = isOwner
      ? { id: reservation.renterId, email: reservation.renter.profile.email }
      : { id: reservation.listing.ownerId, email: reservation.listing.owner.email };

    const report = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "reservation" WHERE "id" = ${reservationId} FOR UPDATE`;
      const open = await tx.report.count({
        where: { reservationId, type: dto.type, status: { in: [ReportStatus.OPEN, ReportStatus.IN_REVIEW] } },
      });
      if (open > 0) throw Errors.reportExists();
      return tx.report.create({
        data: { type: dto.type, creatorId: user.id, reportedId: reported.id, reservationId, description: dto.description },
      });
    });

    const uploaded: string[] = [];
    try {
      for (const image of processed) {
        const key = this.images.keyFor('reports', report.id, image.extension);
        await this.storage.put(key, image.buffer, image.contentType);
        uploaded.push(key);
      }
      if (uploaded.length > 0) {
        await this.prisma.reportImage.createMany({
          data: uploaded.map((objectKey, sortOrder) => ({ reportId: report.id, objectKey, sortOrder })),
        });
      }
    } catch (error) {
      await Promise.allSettled(uploaded.map((key) => this.storage.delete(key)));
      await this.prisma.report.delete({ where: { id: report.id } }).catch(() => undefined);
      throw error;
    }

    await this.audit.log({
      actorId: user.id,
      action: 'REPORT_CREATED',
      entity: 'report',
      entityId: report.id,
      metadata: { type: dto.type, reservationId },
    });
    await this.mail.reportReceived(reported.email, reservation.listing.title);
    return { id: report.id, type: report.type, status: report.status, createdAt: toColombiaIso(report.createdAt) };
  }
}
