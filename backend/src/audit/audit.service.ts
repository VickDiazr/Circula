import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditEntry {
  actorId?: number | null;
  action: string;
  entity: string;
  entityId?: number | null;
  metadata?: Prisma.InputJsonObject;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  statusChange(entry: { actorId: number | null; entity: string; entityId: number; from: string | null; to: string }): Promise<void> {
    return this.log({
      actorId: entry.actorId,
      action: 'STATUS_CHANGED',
      entity: entry.entity,
      entityId: entry.entityId,
      metadata: { from: entry.from, to: entry.to },
    });
  }

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.eventLog.create({
        data: {
          actorId: entry.actorId ?? null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId ?? null,
          metadata: entry.metadata ?? Prisma.JsonNull,
        },
      });
    } catch (error) {
      this.logger.error(`No se pudo registrar el evento ${entry.action}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
