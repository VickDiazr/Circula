import { TasksService } from '../src/tasks/tasks.service.js';
import { bearer, createListingRow, createTestApp, idemKey, signedWebhook, TestContext } from './helpers.js';

describe('Suscripción', () => {
  let ctx: TestContext;
  let tasks: TasksService;
  const PERIOD = 30 * 86_400_000;

  beforeAll(async () => {
    ctx = await createTestApp();
    tasks = ctx.app.get(TasksService);
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const business = () => ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Tienda', lastName: undefined });
  const planId = async (code: string) => (await ctx.prisma.plan.findUniqueOrThrow({ where: { code } })).id;
  const get = (token: string) => ctx.http().get('/api/v1/me/subscription').set(bearer(token));
  const change = (token: string, body: Record<string, unknown>, key: string | null = idemKey()) => {
    let req = ctx.http().post('/api/v1/me/subscription').set(bearer(token));
    if (key) req = req.set('Idempotency-Key', key);
    return req.send(body);
  };
  const dbBusiness = (id: number) => ctx.prisma.business.findUniqueOrThrow({ where: { profileId: id }, include: { plan: true } });

  it('GET devuelve el plan, el vencimiento y las publicaciones activas; una persona recibe FORBIDDEN', async () => {
    const owner = await business();
    await createListingRow(ctx, owner.id);
    await createListingRow(ctx, owner.id, { status: 'PAUSED' });
    const response = await get(owner.accessToken);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      plan: { id: 1, code: 'FREE', name: 'Gratuito', priceMonthly: 0, maxActiveListings: 1 },
      expiresAt: null,
      activeListings: 1,
    });
    const person = await ctx.registerAndVerify();
    expect((await get(person.accessToken)).body.code).toBe('FORBIDDEN');
    expect((await change(person.accessToken, { planId: 2, simulateResult: 'APPROVE' })).status).toBe(403);
  });

  it('pasar al plan gratuito cambia de inmediato y no cobra', async () => {
    const owner = await business();
    await ctx.prisma.business.update({ where: { profileId: owner.id }, data: { planId: await planId('INICIAL'), planExpiresAt: new Date(Date.now() + PERIOD) } });
    const response = await change(owner.accessToken, { planId: 1 });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      payment: null,
      subscription: { plan: { id: 1, code: 'FREE', name: 'Gratuito', priceMonthly: 0, maxActiveListings: 1 }, expiresAt: null, activeListings: 0 },
    });
    expect((await dbBusiness(owner.id)).planExpiresAt).toBeNull();
    expect(await ctx.prisma.payment.count({ where: { businessId: owner.id } })).toBe(0);
  });

  it('bajar a un plan con menos cupo que las publicaciones activas da PLAN_LIMIT', async () => {
    const owner = await business();
    await ctx.prisma.business.update({ where: { profileId: owner.id }, data: { planId: await planId('INICIAL'), planExpiresAt: new Date(Date.now() + PERIOD) } });
    await createListingRow(ctx, owner.id, { title: 'Uno' });
    await createListingRow(ctx, owner.id, { title: 'Dos' });
    const response = await change(owner.accessToken, { planId: 1 });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('PLAN_LIMIT');
    expect((await dbBusiness(owner.id)).plan.code).toBe('INICIAL');
  });

  it('plan pagado con APPROVE: activa el plan por 30 días', async () => {
    const owner = await business();
    const started = Date.now();
    const response = await change(owner.accessToken, { planId: 2, simulateResult: 'APPROVE' });
    expect(response.status).toBe(200);
    expect(response.body.payment).toEqual({ id: expect.any(Number), status: 'APPROVED', amount: 76900 });
    expect(response.body.subscription.plan).toEqual({ id: 2, code: 'INICIAL', name: 'Inicial', priceMonthly: 76900, maxActiveListings: 5 });
    const expiresAt = (await dbBusiness(owner.id)).planExpiresAt!.getTime();
    expect(expiresAt - started).toBeGreaterThanOrEqual(PERIOD - 1000);
    expect(expiresAt - Date.now()).toBeLessThanOrEqual(PERIOD);
    expect(response.body.subscription.expiresAt).toMatch(/-05:00$/);
    const payment = await ctx.prisma.payment.findFirstOrThrow({ where: { businessId: owner.id } });
    expect(payment).toMatchObject({ purpose: 'SUBSCRIPTION', planId: 2, reservationId: null, amount: 76900 });
  });

  it('FAIL: 402 y el plan no cambia', async () => {
    const owner = await business();
    const response = await change(owner.accessToken, { planId: 3, simulateResult: 'FAIL' });
    expect(response.status).toBe(402);
    expect(response.body.code).toBe('PAYMENT_FAILED');
    expect((await dbBusiness(owner.id)).plan.code).toBe('FREE');
  });

  it('TIMEOUT: 202 sin cambiar el plan; el webhook aprobado lo activa y el rechazado lo deja igual', async () => {
    const owner = await business();
    const response = await change(owner.accessToken, { planId: 3, simulateResult: 'TIMEOUT' });
    expect(response.status).toBe(202);
    expect(response.body.payment).toMatchObject({ status: 'PENDING', amount: 172900 });
    expect(response.body.subscription.plan.code).toBe('FREE');
    expect((await dbBusiness(owner.id)).plan.code).toBe('FREE');

    const approved = await signedWebhook(ctx, { reference: String(response.body.payment.id), status: 'APPROVED', gatewayRef: `GW-${idemKey()}` });
    expect(approved.status).toBe(204);
    const after = await dbBusiness(owner.id);
    expect(after.plan.code).toBe('AVANZADO');
    expect(after.planExpiresAt!.getTime() - Date.now()).toBeGreaterThan(PERIOD - 5000);

    const other = await business();
    const timedOut = await change(other.accessToken, { planId: 2, simulateResult: 'TIMEOUT' });
    expect((await signedWebhook(ctx, { reference: String(timedOut.body.payment.id), status: 'DECLINED' })).status).toBe(204);
    expect((await dbBusiness(other.id)).plan.code).toBe('FREE');
  });

  it('renovar el mismo plan vigente suma el periodo al vencimiento actual', async () => {
    const owner = await business();
    await change(owner.accessToken, { planId: 2, simulateResult: 'APPROVE' });
    const first = (await dbBusiness(owner.id)).planExpiresAt!.getTime();
    await change(owner.accessToken, { planId: 2, simulateResult: 'APPROVE' });
    expect((await dbBusiness(owner.id)).planExpiresAt!.getTime()).toBe(first + PERIOD);

    await ctx.prisma.business.update({ where: { profileId: owner.id }, data: { planExpiresAt: new Date(Date.now() - 1000) } });
    await change(owner.accessToken, { planId: 2, simulateResult: 'APPROVE' });
    const restarted = (await dbBusiness(owner.id)).planExpiresAt!.getTime();
    expect(restarted).toBeGreaterThan(Date.now() + PERIOD - 5000);
    expect(restarted).toBeLessThanOrEqual(Date.now() + PERIOD);
  });

  it('valida el cuerpo, el plan y la clave, y repite la respuesta con la misma clave', async () => {
    const owner = await business();
    expect((await change(owner.accessToken, { planId: 9999, simulateResult: 'APPROVE' })).body.code).toBe('VALIDATION');
    expect((await change(owner.accessToken, { planId: 2 })).body.code).toBe('VALIDATION');
    expect((await change(owner.accessToken, { planId: 2, simulateResult: 'APPROVE' }, null)).body.code).toBe('VALIDATION');
    expect((await change(owner.accessToken, { planId: 1 }, 'no-es-uuid')).body.code).toBe('VALIDATION');

    const key = idemKey();
    const first = await change(owner.accessToken, { planId: 2, simulateResult: 'APPROVE' }, key);
    const second = await change(owner.accessToken, { planId: 2, simulateResult: 'APPROVE' }, key);
    expect(second.status).toBe(200);
    expect(second.body.payment).toEqual(first.body.payment);
    expect(await ctx.prisma.payment.count({ where: { businessId: owner.id } })).toBe(1);

    const otherBody = await change(owner.accessToken, { planId: 2, simulateResult: 'FAIL' }, key);
    expect(otherBody.status).toBe(422);
    expect(otherBody.body.code).toBe('IDEMPOTENCY_CONFLICT');
    const otherPlan = await change(owner.accessToken, { planId: 3, simulateResult: 'APPROVE' }, key);
    expect(otherPlan.body.code).toBe('IDEMPOTENCY_CONFLICT');
  });

  it('la tarea de vencimiento pasa al plan gratuito y pausa las publicaciones más recientes', async () => {
    const owner = await business();
    await ctx.prisma.business.update({
      where: { profileId: owner.id },
      data: { planId: await planId('INICIAL'), planExpiresAt: new Date(Date.now() - 60_000) },
    });
    const oldest = await createListingRow(ctx, owner.id, { title: 'Antigua', createdAt: new Date('2026-01-01T00:00:00Z') });
    const middle = await createListingRow(ctx, owner.id, { title: 'Media', createdAt: new Date('2026-02-01T00:00:00Z') });
    const newest = await createListingRow(ctx, owner.id, { title: 'Reciente', createdAt: new Date('2026-03-01T00:00:00Z') });
    const alreadyPaused = await createListingRow(ctx, owner.id, { title: 'Pausada', status: 'PAUSED' });

    const notYet = await business();
    await ctx.prisma.business.update({ where: { profileId: notYet.id }, data: { planId: await planId('INICIAL'), planExpiresAt: new Date(Date.now() + PERIOD) } });

    expect(await tasks.expireSubscriptions()).toBeGreaterThanOrEqual(1);
    const row = await dbBusiness(owner.id);
    expect(row.plan.code).toBe('FREE');
    expect(row.planExpiresAt).toBeNull();
    const statuses = async () =>
      Object.fromEntries((await ctx.prisma.listing.findMany({ where: { ownerId: owner.id } })).map((l) => [l.id, l.status]));
    expect(await statuses()).toEqual({ [oldest.id]: 'ACTIVE', [middle.id]: 'PAUSED', [newest.id]: 'PAUSED', [alreadyPaused.id]: 'PAUSED' });
    expect((await dbBusiness(notYet.id)).plan.code).toBe('INICIAL');

    const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'business', entityId: owner.id, action: 'SUBSCRIPTION_EXPIRED' } });
    expect(events.map((e) => e.metadata)).toEqual([{ fromPlanId: 2, toPlanId: 1, pausedListings: 2 }]);

    expect(await tasks.expireSubscriptions()).toBe(0);
    expect(await ctx.prisma.eventLog.count({ where: { entity: 'business', entityId: owner.id, action: 'SUBSCRIPTION_EXPIRED' } })).toBe(1);
  });
});
