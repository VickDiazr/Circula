import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import sharp from 'sharp';
import { ListingStatus, ReservationStatus } from '../generated/prisma/client.js';
import { AppModule } from '../src/app.module.js';
import { MailMessage, MailPort } from '../src/mail/mail.port.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { configureApp } from '../src/setup.js';
import { todayInColombia } from '../src/common/dates.js';

export const PASSWORD = 'ClaveSegura123';

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  mails: MailMessage[];
  http: () => ReturnType<typeof request>;
  codeFor: (email: string) => string;
  register: (overrides?: Record<string, unknown>) => Promise<{ email: string; id: number }>;
  registerAndVerify: (overrides?: Record<string, unknown>) => Promise<{ email: string; id: number; accessToken: string; refreshToken: string }>;
}

export const uniqueEmail = (prefix = 'u') => `${prefix}-${randomUUID().slice(0, 8)}@correo.co`;

export async function createTestApp(): Promise<TestContext> {
  const mails: MailMessage[] = [];
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailPort)
    .useValue({
      send: async (message: MailMessage) => {
        mails.push(message);
      },
    })
    .compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app, false);
  await app.init();

  const http = () => request(app.getHttpServer());
  const codeFor = (email: string): string => {
    const mail = [...mails].reverse().find((m) => m.to === email);
    const code = mail?.text.match(/\b\d{6}\b/)?.[0];
    if (!code) throw new Error(`No hay código enviado a ${email}`);
    return code;
  };

  const register = async (overrides: Record<string, unknown> = {}) => {
    const email = (overrides['email'] as string | undefined) ?? uniqueEmail();
    const response = await http()
      .post('/api/v1/auth/register')
      .send({
        accountType: 'PERSON',
        name: 'Camila',
        lastName: 'Torres',
        email,
        password: PASSWORD,
        policyVersion: '1.0',
        acceptsPolicy: true,
        isAdult: true,
        ...overrides,
      });
    if (response.status !== 201) throw new Error(`Registro falló: ${response.status} ${JSON.stringify(response.body)}`);
    return { email: response.body.email as string, id: response.body.id as number };
  };

  const registerAndVerify = async (overrides: Record<string, unknown> = {}) => {
    const account = await register(overrides);
    const response = await http().post('/api/v1/auth/verify-email').send({ email: account.email, code: codeFor(account.email) });
    if (response.status !== 200) throw new Error(`Verificación falló: ${response.status} ${JSON.stringify(response.body)}`);
    return { ...account, accessToken: response.body.accessToken as string, refreshToken: response.body.refreshToken as string };
  };

  return { app, prisma: app.get(PrismaService), mails, http, codeFor, register, registerAndVerify };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function dayFromNow(days: number): string {
  const base = new Date(todayInColombia() + 'T00:00:00Z');
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export const pngBuffer = (color = '#336699') =>
  sharp({ create: { width: 64, height: 48, channels: 3, background: color } }).png().toBuffer();

export async function createListingRow(
  ctx: TestContext,
  ownerId: number,
  overrides: Partial<{ title: string; status: ListingStatus; pricePerDay: number; categoryId: number; zoneId: number; createdAt: Date }> = {},
) {
  const category = await ctx.prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const zone = await ctx.prisma.zone.findFirstOrThrow({ orderBy: { id: 'asc' } });
  return ctx.prisma.listing.create({
    data: {
      ownerId,
      categoryId: overrides.categoryId ?? category.id,
      zoneId: overrides.zoneId ?? zone.id,
      title: overrides.title ?? 'Taladro percutor',
      description: 'Taladro de 750 W con juego de brocas.',
      pricePerDay: overrides.pricePerDay ?? 20000,
      pickupAddress: 'Carrera 13 # 50-10, Bogotá',
      status: overrides.status ?? 'ACTIVE',
      createdAt: overrides.createdAt,
    },
  });
}

export async function createReservationRow(
  ctx: TestContext,
  listingId: number,
  renterId: number,
  startDate: string,
  endDate: string,
  status: ReservationStatus = 'PENDING',
  extra: Partial<{ expiresAt: Date | null }> = {},
) {
  const days = Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1;
  return ctx.prisma.reservation.create({
    data: {
      listingId,
      renterId,
      status,
      startDate: new Date(`${startDate}T00:00:00Z`),
      endDate: new Date(`${endDate}T00:00:00Z`),
      pricePerDay: 20000,
      rentalAmount: 20000 * days,
      totalAmount: 20000 * days,
      expiresAt: extra.expiresAt ?? null,
    },
  });
}

export const idemKey = () => randomUUID();

export function signedWebhook(ctx: TestContext, payload: Record<string, unknown>, secret = process.env['WEBHOOK_SECRET']!) {
  const raw = JSON.stringify(payload);
  const signature = createHmac('sha256', secret).update(raw).digest('hex');
  return ctx.http().post('/api/v1/webhooks/payments').set('Content-Type', 'application/json').set('x-signature', signature).send(raw);
}
