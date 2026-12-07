import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { MailMessage, MailPort } from '../src/mail/mail.port.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { configureApp } from '../src/setup.js';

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
