import { PaymentGatewayPort } from '../src/payments/payment-gateway.port.js';
import { bearer, createListingRow, createReservationRow, createTestApp, dayFromNow, idemKey, signedWebhook, TestContext } from './helpers.js';

describe('Pagos y webhook', () => {
  const ref = (name: string) => `${name}-${idemKey()}`;
  const refs: Record<string, string> = {};
  const fixed = (name: string) => (refs[name] ??= ref(name));
  let ctx: TestContext;
  let gateway: PaymentGatewayPort;

  beforeAll(async () => {
    ctx = await createTestApp();
    gateway = ctx.app.get(PaymentGatewayPort);
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  async function scene(status: 'ACCEPTED' | 'PAYMENT_PENDING' | 'PENDING' | 'PAID' = 'ACCEPTED', expiresAt: Date | null = new Date(Date.now() + 3_600_000)) {
    const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Bicicletas del Norte', lastName: undefined });
    const renter = await ctx.registerAndVerify();
    const listing = await createListingRow(ctx, owner.id, { title: 'Bicicleta de ruta' });
    const reservation = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), status, { expiresAt });
    return { owner, renter, listing, reservation };
  }

  const pay = (token: string, id: number, simulateResult: string, key: string | null = idemKey()) => {
    let req = ctx.http().post(`/api/v1/reservations/${id}/payments`).set(bearer(token));
    if (key) req = req.set('Idempotency-Key', key);
    return req.send({ simulateResult });
  };
  const state = async (id: number) => (await ctx.prisma.reservation.findUniqueOrThrow({ where: { id } })).status;
  const payments = (reservationId: number) => ctx.prisma.payment.findMany({ where: { reservationId }, orderBy: { id: 'asc' } });

  describe('POST /reservations/{id}/payments', () => {
    it('APPROVE: pago aprobado, reserva PAID con dirección, correo a las dos partes', async () => {
      const { owner, renter, reservation } = await scene();
      const before = ctx.mails.length;
      const response = await pay(renter.accessToken, reservation.id, 'APPROVE');
      expect(response.status).toBe(200);
      expect(response.body.payment).toEqual({ id: expect.any(Number), status: 'APPROVED', amount: reservation.totalAmount });
      expect(response.body.reservation).toMatchObject({ id: reservation.id, status: 'PAID', expiresAt: null, pickupAddress: 'Carrera 13 # 50-10, Bogotá' });

      const [payment] = await payments(reservation.id);
      expect(payment).toMatchObject({ status: 'APPROVED', purpose: 'RESERVATION', amount: reservation.totalAmount });
      expect(payment.gatewayRef).toMatch(/^SIM-[0-9a-f-]{36}$/);
      const sent = ctx.mails.slice(before).filter((m) => m.subject === 'Pago confirmado').map((m) => m.to);
      expect(sent.sort()).toEqual([owner.email, renter.email].sort());

      const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'reservation', entityId: reservation.id } });
      expect(events.map((e) => e.metadata)).toContainEqual({ from: 'ACCEPTED', to: 'PAID' });
    });

    it('FAIL: 402 PAYMENT_FAILED, la reserva sigue ACCEPTED y se puede reintentar con otra clave', async () => {
      const { renter, reservation } = await scene();
      const failed = await pay(renter.accessToken, reservation.id, 'FAIL');
      expect(failed.status).toBe(402);
      expect(failed.body).toEqual({ code: 'PAYMENT_FAILED', message: expect.any(String), details: {} });
      expect(await state(reservation.id)).toBe('ACCEPTED');
      expect((await payments(reservation.id))[0].status).toBe('DECLINED');

      const retry = await pay(renter.accessToken, reservation.id, 'APPROVE');
      expect(retry.status).toBe(200);
      expect(await state(reservation.id)).toBe('PAID');
    });

    it('TIMEOUT: 202 con el pago PENDING y la reserva en PAYMENT_PENDING sin vencimiento', async () => {
      const { renter, reservation } = await scene();
      const started = Date.now();
      const response = await pay(renter.accessToken, reservation.id, 'TIMEOUT');
      expect(Date.now() - started).toBeGreaterThanOrEqual(190);
      expect(response.status).toBe(202);
      expect(response.body.payment.status).toBe('PENDING');
      expect(response.body.reservation).toMatchObject({ status: 'PAYMENT_PENDING', expiresAt: null });
      expect(response.body.reservation).not.toHaveProperty('pickupAddress');
    });

    it('reintento desde PAYMENT_PENDING: marca TIMEOUT el pago anterior y crea el nuevo', async () => {
      const { renter, reservation } = await scene();
      await pay(renter.accessToken, reservation.id, 'TIMEOUT');
      const retry = await pay(renter.accessToken, reservation.id, 'APPROVE');
      expect(retry.status).toBe(200);
      expect((await payments(reservation.id)).map((p) => p.status)).toEqual(['TIMEOUT', 'APPROVED']);
      expect(await state(reservation.id)).toBe('PAID');
    });

    it('reintento desde PAYMENT_PENDING: si la pasarela ya aprobó el pago anterior, no cobra otra vez', async () => {
      const { renter, reservation } = await scene();
      await pay(renter.accessToken, reservation.id, 'TIMEOUT');
      const original = gateway.getStatus.bind(gateway);
      gateway.getStatus = async () => ({ status: 'APPROVED', gatewayRef: fixed('SIM-aprobado-antes') });
      try {
        const retry = await pay(renter.accessToken, reservation.id, 'FAIL');
        expect(retry.status).toBe(200);
        expect(retry.body.reservation.status).toBe('PAID');
      } finally {
        gateway.getStatus = original;
      }
      const rows = await payments(reservation.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ status: 'APPROVED', gatewayRef: fixed('SIM-aprobado-antes') });
    });

    it('reintento desde PAYMENT_PENDING con la pasarela aún sin respuesta y un FAIL devuelve la reserva a ACCEPTED con plazo', async () => {
      const { renter, reservation } = await scene();
      await pay(renter.accessToken, reservation.id, 'TIMEOUT');
      const retry = await pay(renter.accessToken, reservation.id, 'FAIL');
      expect(retry.status).toBe(402);
      const row = await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: reservation.id } });
      expect(row.status).toBe('ACCEPTED');
      expect(row.expiresAt!.getTime() - Date.now()).toBeGreaterThan(23.9 * 3_600_000);
      expect((await payments(reservation.id)).map((p) => p.status)).toEqual(['TIMEOUT', 'DECLINED']);
    });

    it('la misma clave repite la respuesta sin cobrar otra vez', async () => {
      for (const [simulate, status] of [['APPROVE', 200], ['FAIL', 402], ['TIMEOUT', 202]] as const) {
        const { renter, reservation } = await scene();
        const key = idemKey();
        const first = await pay(renter.accessToken, reservation.id, simulate, key);
        const second = await pay(renter.accessToken, reservation.id, simulate, key);
        expect({ simulate, first: first.status, second: second.status }).toEqual({ simulate, first: status, second: status });
        expect(second.body).toEqual(first.body);
        expect(await payments(reservation.id)).toHaveLength(1);
      }
    });

    it('la misma clave con otro cuerpo u otra reserva da IDEMPOTENCY_CONFLICT', async () => {
      const { renter, reservation } = await scene();
      const other = await createReservationRow(ctx, reservation.listingId, renter.id, dayFromNow(10), dayFromNow(11), 'ACCEPTED', {
        expiresAt: new Date(Date.now() + 3_600_000),
      });
      const key = idemKey();
      expect((await pay(renter.accessToken, reservation.id, 'APPROVE', key)).status).toBe(200);
      const changed = await pay(renter.accessToken, reservation.id, 'FAIL', key);
      expect(changed.status).toBe(422);
      expect(changed.body.code).toBe('IDEMPOTENCY_CONFLICT');
      const moved = await pay(renter.accessToken, other.id, 'APPROVE', key);
      expect(moved.status).toBe(422);
      expect(moved.body.code).toBe('IDEMPOTENCY_CONFLICT');
      expect(await state(other.id)).toBe('ACCEPTED');
    });

    it('exige una Idempotency-Key UUID v4', async () => {
      const { renter, reservation } = await scene();
      for (const key of [null, 'abc', '123e4567-e89b-12d3-a456-426614174000']) {
        const response = await pay(renter.accessToken, reservation.id, 'APPROVE', key);
        expect({ key, status: response.status, code: response.body.code }).toEqual({ key, status: 400, code: 'VALIDATION' });
      }
      const body = await ctx.http().post(`/api/v1/reservations/${reservation.id}/payments`).set(bearer(renter.accessToken)).set('Idempotency-Key', idemKey()).send({ simulateResult: 'QUIZAS' });
      expect(body.body.code).toBe('VALIDATION');
    });

    it('rechaza a otro usuario, al dueño, reservas vencidas, en otro estado o inexistentes', async () => {
      const { owner, renter, reservation } = await scene();
      const stranger = await ctx.registerAndVerify();
      expect((await pay(stranger.accessToken, reservation.id, 'APPROVE')).body.code).toBe('FORBIDDEN');
      expect((await pay(owner.accessToken, reservation.id, 'APPROVE')).body.code).toBe('FORBIDDEN');
      expect((await pay(renter.accessToken, 999999, 'APPROVE')).status).toBe(404);

      const expired = await scene('ACCEPTED', new Date(Date.now() - 1000));
      const late = await pay(expired.renter.accessToken, expired.reservation.id, 'APPROVE');
      expect(late.status).toBe(409);
      expect(late.body.code).toBe('INVALID_STATUS');
      expect(await payments(expired.reservation.id)).toHaveLength(0);

      for (const status of ['PENDING', 'PAID'] as const) {
        const other = await scene(status, null);
        expect((await pay(other.renter.accessToken, other.reservation.id, 'APPROVE')).body.code).toBe('INVALID_STATUS');
      }
    });

    it('dos pagos simultáneos con claves distintas: solo uno se aprueba', async () => {
      const { renter, reservation } = await scene();
      const results = await Promise.all([pay(renter.accessToken, reservation.id, 'APPROVE'), pay(renter.accessToken, reservation.id, 'APPROVE')]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect((await payments(reservation.id)).filter((p) => p.status === 'APPROVED')).toHaveLength(1);
    });
  });

  describe('POST /webhooks/payments', () => {
    const event = (paymentId: number, status: string, gatewayRef: string | null = `WH-${idemKey()}`) => ({
      reference: String(paymentId),
      status,
      ...(gatewayRef ? { gatewayRef } : {}),
    });

    async function timedOut() {
      const data = await scene();
      await pay(data.renter.accessToken, data.reservation.id, 'TIMEOUT');
      const [payment] = await payments(data.reservation.id);
      return { ...data, payment };
    }

    it('rechaza firmas ausentes o inválidas con 401', async () => {
      const { payment } = await timedOut();
      const raw = JSON.stringify(event(payment.id, 'APPROVED'));
      const missing = await ctx.http().post('/api/v1/webhooks/payments').set('Content-Type', 'application/json').send(raw);
      expect(missing.status).toBe(401);
      expect(missing.body.code).toBe('UNAUTHORIZED');
      const wrongSecret = await signedWebhook(ctx, event(payment.id, 'APPROVED'), 'otro-secreto');
      expect(wrongSecret.status).toBe(401);
      const garbage = await ctx.http().post('/api/v1/webhooks/payments').set('Content-Type', 'application/json').set('x-signature', 'zz').send(raw);
      expect(garbage.status).toBe(401);
      expect((await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('PENDING');
    });

    it('una aprobación después de un TIMEOUT deja la reserva PAID y avisa a las dos partes', async () => {
      const { owner, renter, reservation, payment } = await timedOut();
      const before = ctx.mails.length;
      const response = await signedWebhook(ctx, event(payment.id, 'APPROVED', fixed('GW-123')));
      expect(response.status).toBe(204);
      expect(await state(reservation.id)).toBe('PAID');
      expect(await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).toMatchObject({ status: 'APPROVED', gatewayRef: fixed('GW-123') });
      expect(ctx.mails.slice(before).filter((m) => m.subject === 'Pago confirmado').map((m) => m.to).sort()).toEqual([owner.email, renter.email].sort());
    });

    it('el mismo evento dos veces no cambia nada', async () => {
      const { reservation, payment } = await timedOut();
      const body = event(payment.id, 'APPROVED', fixed('GW-REPETIDO'));
      expect((await signedWebhook(ctx, body)).status).toBe(204);
      const snapshot = await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      const mails = ctx.mails.length;
      const events = await ctx.prisma.eventLog.count({ where: { entity: 'reservation', entityId: reservation.id } });

      expect((await signedWebhook(ctx, body)).status).toBe(204);
      expect((await signedWebhook(ctx, event(payment.id, 'DECLINED'))).status).toBe(204);
      expect(await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).toEqual(snapshot);
      expect(await state(reservation.id)).toBe('PAID');
      expect(ctx.mails.length).toBe(mails);
      expect(await ctx.prisma.eventLog.count({ where: { entity: 'reservation', entityId: reservation.id } })).toBe(events);
    });

    it('una aprobación cuando la reserva ya estaba pagada deja el pago REFUNDED y llama a refund', async () => {
      const { renter, reservation, payment } = await timedOut();
      expect((await pay(renter.accessToken, reservation.id, 'APPROVE')).status).toBe(200);
      const refunds: string[] = [];
      const original = gateway.refund.bind(gateway);
      gateway.refund = async (ref: string) => {
        refunds.push(ref);
      };
      try {
        expect((await signedWebhook(ctx, event(payment.id, 'APPROVED', fixed('GW-DUPLICADO')))).status).toBe(204);
      } finally {
        gateway.refund = original;
      }
      expect(refunds).toEqual([fixed('GW-DUPLICADO')]);
      expect((await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('REFUNDED');
      expect(await state(reservation.id)).toBe('PAID');
      expect((await payments(reservation.id)).filter((p) => p.status === 'APPROVED')).toHaveLength(1);
    });

    it('una aprobación sobre una reserva que ya no admite pago también se reembolsa', async () => {
      const { reservation, payment } = await timedOut();
      await ctx.prisma.reservation.update({ where: { id: reservation.id }, data: { status: 'CANCELLED' } });
      expect((await signedWebhook(ctx, event(payment.id, 'APPROVED', fixed('GW-TARDE')))).status).toBe(204);
      expect((await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('REFUNDED');
      expect(await state(reservation.id)).toBe('CANCELLED');
    });

    it('un rechazo devuelve la reserva a ACCEPTED con un nuevo plazo de pago', async () => {
      const { reservation, payment } = await timedOut();
      expect(await state(reservation.id)).toBe('PAYMENT_PENDING');
      expect((await signedWebhook(ctx, event(payment.id, 'DECLINED', null))).status).toBe(204);
      const row = await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: reservation.id } });
      expect(row.status).toBe('ACCEPTED');
      expect(row.expiresAt!.getTime() - Date.now()).toBeGreaterThan(23.9 * 3_600_000);
      expect((await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('DECLINED');
    });

    it('procesa también los pagos marcados TIMEOUT', async () => {
      const { renter, reservation, payment } = await timedOut();
      await pay(renter.accessToken, reservation.id, 'TIMEOUT');
      expect((await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('TIMEOUT');
      expect((await signedWebhook(ctx, event(payment.id, 'APPROVED', fixed('GW-LENTO')))).status).toBe(204);
      expect(await state(reservation.id)).toBe('PAID');
    });

    it('referencias inexistentes dan NOT_FOUND y cuerpos inválidos dan VALIDATION', async () => {
      const missing = await signedWebhook(ctx, event(999999, 'APPROVED'));
      expect(missing.status).toBe(404);
      expect(missing.body.code).toBe('NOT_FOUND');
      expect((await signedWebhook(ctx, { reference: 'abc', status: 'APPROVED', gatewayRef: 'x' })).status).toBe(404);
      const { payment } = await timedOut();
      expect((await signedWebhook(ctx, event(payment.id, 'QUIZAS'))).body.code).toBe('VALIDATION');
      expect((await signedWebhook(ctx, event(payment.id, 'APPROVED', null))).body.code).toBe('VALIDATION');
      expect((await signedWebhook(ctx, { ...event(payment.id, 'APPROVED'), extra: 1 })).body.code).toBe('VALIDATION');
    });
  });
});
