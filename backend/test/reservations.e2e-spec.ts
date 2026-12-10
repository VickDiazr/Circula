import { bearer, createListingRow, createReservationRow, createTestApp, dayFromNow, TestContext } from './helpers.js';

describe('Reservas', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  async function scene(ownerKind: 'PERSON' | 'BUSINESS' = 'BUSINESS') {
    const owner =
      ownerKind === 'BUSINESS'
        ? await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Bicicletas del Norte', lastName: undefined })
        : await ctx.registerAndVerify({ name: 'Dueña', lastName: 'Gómez' });
    const renter = await ctx.registerAndVerify({ name: 'Camila', lastName: 'Torres' });
    const listing = await createListingRow(ctx, owner.id, { pricePerDay: 35000, title: 'Bicicleta de ruta' });
    return { owner, renter, listing };
  }

  const request = (token: string, listingId: number, start: string, end: string, deliveryMethod = 'PICKUP') =>
    ctx.http().post('/api/v1/reservations').set(bearer(token)).send({ listingId, startDate: start, endDate: end, deliveryMethod });

  const act = (token: string, id: number, action: string, body?: Record<string, unknown>) =>
    ctx.http().post(`/api/v1/reservations/${id}/${action}`).set(bearer(token)).send(body);

  describe('crear', () => {
    it('crea la solicitud con los montos de un dueño empresa y avisa al dueño', async () => {
      const { owner, renter, listing } = await scene('BUSINESS');
      const response = await request(renter.accessToken, listing.id, dayFromNow(3), dayFromNow(4));
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        status: 'PENDING',
        startDate: dayFromNow(3),
        endDate: dayFromNow(4),
        deliveryMethod: 'PICKUP',
        listing: { id: listing.id, title: 'Bicicleta de ruta', coverImageUrl: null },
        renter: { id: renter.id, name: 'Camila Torres' },
        owner: { id: owner.id, name: 'Bicicletas del Norte', type: 'BUSINESS' },
        amounts: { pricePerDay: 35000, days: 2, rentalAmount: 70000, serviceFee: 4200, shippingCost: 0, policyCost: 7000, totalAmount: 81200 },
        deliveredAt: null,
        returnedAt: null,
      });
      expect(response.body).not.toHaveProperty('commissionAmount');
      expect(response.body).not.toHaveProperty('pickupAddress');
      const ttl = Date.parse(response.body.expiresAt) - Date.now();
      expect(ttl).toBeGreaterThan(23.9 * 3_600_000);
      expect(ttl).toBeLessThanOrEqual(24 * 3_600_000);
      expect(response.body.createdAt).toMatch(/-05:00$/);

      const row = await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: response.body.id } });
      expect(row).toMatchObject({ commissionAmount: 5600, rentalAmount: 70000, totalAmount: 81200 });
      expect(ctx.mails.some((m) => m.to === owner.email && m.subject.includes('solicitud'))).toBe(true);
      const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'reservation', entityId: response.body.id } });
      expect(events[0]).toMatchObject({ action: 'STATUS_CHANGED', actorId: renter.id, metadata: { from: null, to: 'PENDING' } });
    });

    it('con dueño persona no hay comisión y el envío usa la tarifa fija', async () => {
      const { renter, listing } = await scene('PERSON');
      const response = await request(renter.accessToken, listing.id, dayFromNow(10), dayFromNow(10), 'SHIPPING');
      expect(response.status).toBe(201);
      expect(response.body.amounts).toMatchObject({ days: 1, rentalAmount: 35000, policyCost: 3500, shippingCost: 0, serviceFee: 2100, totalAmount: 40600 });
      const row = await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: response.body.id } });
      expect(row.commissionAmount).toBe(0);
      expect(row.deliveryMethod).toBe('SHIPPING');
    });

    it('rechaza a una empresa, una publicación propia, una pausada y una inexistente', async () => {
      const { owner, listing } = await scene('PERSON');
      const business = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Empresa', lastName: undefined });
      expect((await request(business.accessToken, listing.id, dayFromNow(3), dayFromNow(4))).body.code).toBe('FORBIDDEN');

      const own = await request(owner.accessToken, listing.id, dayFromNow(3), dayFromNow(4));
      expect(own.status).toBe(403);
      expect(own.body.code).toBe('FORBIDDEN');

      const renter = await ctx.registerAndVerify();
      const paused = await createListingRow(ctx, owner.id, { status: 'PAUSED' });
      const pausedResponse = await request(renter.accessToken, paused.id, dayFromNow(3), dayFromNow(4));
      expect(pausedResponse.status).toBe(409);
      expect(pausedResponse.body.code).toBe('LISTING_PAUSED');

      for (const status of ['DELETED', 'WITHDRAWN'] as const) {
        const hidden = await createListingRow(ctx, owner.id, { status });
        expect((await request(renter.accessToken, hidden.id, dayFromNow(3), dayFromNow(4))).body.code).toBe('NOT_FOUND');
      }
      expect((await request(renter.accessToken, 999999, dayFromNow(3), dayFromNow(4))).status).toBe(404);
    });

    it('valida las fechas: pasadas, fin antes del inicio, formato y fechas inexistentes', async () => {
      const { renter, listing } = await scene();
      const cases: [string, string, string][] = [
        ['pasada', dayFromNow(-1), dayFromNow(2)],
        ['fin antes del inicio', dayFromNow(5), dayFromNow(4)],
        ['formato', '11/12/2027', dayFromNow(4)],
        ['inexistente', '2027-02-30', '2027-03-02'],
      ];
      for (const [name, start, end] of cases) {
        const response = await request(renter.accessToken, listing.id, start, end);
        expect({ name, status: response.status, code: response.body.code }).toEqual({ name, status: 400, code: 'VALIDATION' });
      }
      expect((await request(renter.accessToken, listing.id, dayFromNow(0), dayFromNow(0))).status).toBe(201);
    });

    it('responde DATES_TAKEN si se cruza con una reserva bloqueante, pero no con una PENDING', async () => {
      const { renter, listing } = await scene();
      const other = await ctx.registerAndVerify();
      await createReservationRow(ctx, listing.id, other.id, dayFromNow(20), dayFromNow(22), 'PAID');
      await createReservationRow(ctx, listing.id, other.id, dayFromNow(30), dayFromNow(31), 'PENDING');

      for (const [start, end] of [
        [dayFromNow(19), dayFromNow(20)],
        [dayFromNow(21), dayFromNow(21)],
        [dayFromNow(22), dayFromNow(25)],
        [dayFromNow(18), dayFromNow(24)],
      ]) {
        const response = await request(renter.accessToken, listing.id, start, end);
        expect({ start, status: response.status, code: response.body.code }).toEqual({ start, status: 409, code: 'DATES_TAKEN' });
      }
      expect((await request(renter.accessToken, listing.id, dayFromNow(23), dayFromNow(24))).status).toBe(201);
      expect((await request(renter.accessToken, listing.id, dayFromNow(30), dayFromNow(31))).status).toBe(201);
    });
  });

  describe('responder', () => {
    it('aceptar deja ACCEPTED con el plazo de pago, avisa a quien alquila y muestra comisión al dueño', async () => {
      const { owner, renter, listing } = await scene('BUSINESS');
      const created = await request(renter.accessToken, listing.id, dayFromNow(3), dayFromNow(4));
      const response = await act(owner.accessToken, created.body.id, 'reply', { decision: 'ACCEPT' });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ status: 'ACCEPTED', commissionAmount: 5600, payoutAmount: 64400 });
      expect(response.body).not.toHaveProperty('pickupAddress');
      expect(Date.parse(response.body.expiresAt) - Date.now()).toBeGreaterThan(23.9 * 3_600_000);
      expect(ctx.mails.some((m) => m.to === renter.email && m.subject.includes('aceptada'))).toBe(true);

      const asRenter = await ctx.http().get(`/api/v1/reservations/${created.body.id}`).set(bearer(renter.accessToken));
      expect(asRenter.body).not.toHaveProperty('commissionAmount');
      expect(asRenter.body).not.toHaveProperty('payoutAmount');
    });

    it('rechazar deja REJECTED y avisa a quien alquila', async () => {
      const { owner, renter, listing } = await scene();
      const created = await request(renter.accessToken, listing.id, dayFromNow(3), dayFromNow(4));
      const response = await act(owner.accessToken, created.body.id, 'reply', { decision: 'REJECT' });
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('REJECTED');
      expect(ctx.mails.some((m) => m.to === renter.email && m.subject.includes('rechazada'))).toBe(true);
    });

    it('valida el rol, el estado y el cuerpo', async () => {
      const { owner, renter, listing } = await scene();
      const created = await request(renter.accessToken, listing.id, dayFromNow(3), dayFromNow(4));
      expect((await act(renter.accessToken, created.body.id, 'reply', { decision: 'ACCEPT' })).body.code).toBe('FORBIDDEN');
      expect((await act(owner.accessToken, created.body.id, 'reply', { decision: 'TAL_VEZ' })).body.code).toBe('VALIDATION');
      expect((await act(owner.accessToken, 999999, 'reply', { decision: 'ACCEPT' })).body.code).toBe('NOT_FOUND');
      expect((await act(owner.accessToken, created.body.id, 'reply', { decision: 'ACCEPT' })).status).toBe(200);
      const again = await act(owner.accessToken, created.body.id, 'reply', { decision: 'REJECT' });
      expect(again.status).toBe(409);
      expect(again.body.code).toBe('INVALID_STATUS');
    });

    it('una solicitud vencida pero aún PENDING no se puede aceptar', async () => {
      const { owner, renter, listing } = await scene();
      const row = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'PENDING', {
        expiresAt: new Date(Date.now() - 1000),
      });
      expect((await act(owner.accessToken, row.id, 'reply', { decision: 'ACCEPT' })).body.code).toBe('INVALID_STATUS');
    });

    it('al aceptar una solicitud que se cruza con una aceptada, la base responde DATES_TAKEN', async () => {
      const { owner, renter, listing } = await scene();
      const other = await ctx.registerAndVerify();
      const first = await createReservationRow(ctx, listing.id, other.id, dayFromNow(3), dayFromNow(5), 'PENDING');
      const second = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(5), dayFromNow(6), 'PENDING');
      expect((await act(owner.accessToken, first.id, 'reply', { decision: 'ACCEPT' })).status).toBe(200);
      const clash = await act(owner.accessToken, second.id, 'reply', { decision: 'ACCEPT' });
      expect(clash.status).toBe(409);
      expect(clash.body.code).toBe('DATES_TAKEN');
      expect((await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: second.id } })).status).toBe('PENDING');
    });

    it('dos solicitudes cruzadas aceptadas a la vez: exactamente una queda ACCEPTED', async () => {
      const { owner, listing } = await scene();
      const a = await ctx.registerAndVerify();
      const b = await ctx.registerAndVerify();
      const first = await createReservationRow(ctx, listing.id, a.id, dayFromNow(40), dayFromNow(42), 'PENDING');
      const second = await createReservationRow(ctx, listing.id, b.id, dayFromNow(41), dayFromNow(43), 'PENDING');

      const results = await Promise.all([
        act(owner.accessToken, first.id, 'reply', { decision: 'ACCEPT' }),
        act(owner.accessToken, second.id, 'reply', { decision: 'ACCEPT' }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(results.find((r) => r.status === 409)!.body.code).toBe('DATES_TAKEN');
      const accepted = await ctx.prisma.reservation.count({ where: { listingId: listing.id, status: 'ACCEPTED' } });
      expect(accepted).toBe(1);
    });
  });

  describe('listar y consultar', () => {
    it('GET /me/reservations exige as y filtra por rol y estado', async () => {
      const { owner, renter, listing } = await scene('BUSINESS');
      const first = await request(renter.accessToken, listing.id, dayFromNow(3), dayFromNow(4));
      const second = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(10), dayFromNow(11), 'CANCELLED');
      const list = (as: string, query = '') => ctx.http().get(`/api/v1/me/reservations?as=${as}${query}`);

      expect((await list('renter').set(bearer(renter.accessToken))).body.map((r: { id: number }) => r.id)).toEqual([second.id, first.body.id]);
      expect((await list('renter', '&status=PENDING').set(bearer(renter.accessToken))).body.map((r: { id: number }) => r.id)).toEqual([first.body.id]);
      expect((await list('renter', '&status=').set(bearer(renter.accessToken))).body).toHaveLength(2);

      const asOwner = await list('owner').set(bearer(owner.accessToken));
      expect(asOwner.body).toHaveLength(2);
      expect(asOwner.body[1]).toMatchObject({ commissionAmount: 5600, payoutAmount: 64400 });
      expect(asOwner.body[1]).not.toHaveProperty('pickupAddress');
      expect((await list('owner').set(bearer(renter.accessToken))).body).toEqual([]);

      const missing = await ctx.http().get('/api/v1/me/reservations').set(bearer(renter.accessToken));
      expect(missing.status).toBe(400);
      expect(missing.body.code).toBe('VALIDATION');
      expect((await list('otro').set(bearer(renter.accessToken))).body.code).toBe('VALIDATION');
      expect((await list('renter', '&status=NADA').set(bearer(renter.accessToken))).body.code).toBe('VALIDATION');
    });

    it('GET /reservations/{id} solo lo ven las dos partes', async () => {
      const { owner, renter, listing } = await scene();
      const stranger = await ctx.registerAndVerify();
      const row = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4));
      const get = (token: string, id: number | string) => ctx.http().get(`/api/v1/reservations/${id}`).set(bearer(token));
      expect((await get(owner.accessToken, row.id)).status).toBe(200);
      expect((await get(renter.accessToken, row.id)).status).toBe(200);
      expect((await get(stranger.accessToken, row.id)).body.code).toBe('FORBIDDEN');
      expect((await get(renter.accessToken, 999999)).body.code).toBe('NOT_FOUND');
      expect((await get(renter.accessToken, 'x')).body.code).toBe('NOT_FOUND');
    });

    it('pickupAddress solo llega a quien alquila desde PAID en adelante', async () => {
      const { owner, renter, listing } = await scene();
      const row = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'ACCEPTED');
      const view = async (token: string) => (await ctx.http().get(`/api/v1/reservations/${row.id}`).set(bearer(token))).body;

      for (const status of ['PENDING', 'ACCEPTED', 'PAYMENT_PENDING', 'REJECTED', 'CANCELLED', 'EXPIRED'] as const) {
        await ctx.prisma.reservation.update({ where: { id: row.id }, data: { status: 'PENDING' } });
        await ctx.prisma.reservation.update({ where: { id: row.id }, data: { status } });
        expect(await view(renter.accessToken)).not.toHaveProperty('pickupAddress');
      }
      for (const status of ['PAID', 'DELIVERED', 'RETURNED', 'COMPLETED'] as const) {
        await ctx.prisma.reservation.update({ where: { id: row.id }, data: { status } });
        expect((await view(renter.accessToken)).pickupAddress).toBe('Carrera 13 # 50-10, Bogotá');
        expect(await view(owner.accessToken)).not.toHaveProperty('pickupAddress');
      }
    });
  });

  describe('cancelar, entregar y devolver', () => {
    it('cancelar: solo quien alquila, en PENDING o ACCEPTED', async () => {
      const { owner, renter, listing } = await scene();
      const pending = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'PENDING');
      const accepted = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(6), dayFromNow(7), 'ACCEPTED');
      const paid = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(9), dayFromNow(10), 'PAID');

      expect((await act(owner.accessToken, pending.id, 'cancel')).body.code).toBe('FORBIDDEN');
      expect((await act(renter.accessToken, 999999, 'cancel')).status).toBe(404);
      const cancelled = await act(renter.accessToken, pending.id, 'cancel');
      expect(cancelled.status).toBe(200);
      expect(cancelled.body.status).toBe('CANCELLED');
      expect((await act(renter.accessToken, accepted.id, 'cancel')).body.status).toBe('CANCELLED');
      const late = await act(renter.accessToken, paid.id, 'cancel');
      expect(late.status).toBe(409);
      expect(late.body.code).toBe('INVALID_STATUS');
      expect((await act(renter.accessToken, pending.id, 'cancel')).body.code).toBe('INVALID_STATUS');
    });

    it('confirmar la entrega: solo quien alquila y solo desde PAID; guarda deliveredAt', async () => {
      const { owner, renter, listing } = await scene();
      const paid = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'PAID');
      const accepted = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(6), dayFromNow(7), 'ACCEPTED');

      expect((await act(owner.accessToken, paid.id, 'confirm-delivery')).body.code).toBe('FORBIDDEN');
      expect((await act(renter.accessToken, accepted.id, 'confirm-delivery')).body.code).toBe('INVALID_STATUS');
      const delivered = await act(renter.accessToken, paid.id, 'confirm-delivery');
      expect(delivered.status).toBe(200);
      expect(delivered.body).toMatchObject({ status: 'DELIVERED', deliveredAt: expect.stringMatching(/-05:00$/), returnedAt: null });
      expect((await act(renter.accessToken, paid.id, 'confirm-delivery')).body.code).toBe('INVALID_STATUS');
      expect((await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: paid.id } })).deliveredAt).toBeInstanceOf(Date);
    });

    it('confirmar la devolución: solo el dueño y solo desde DELIVERED; guarda returnedAt', async () => {
      const { owner, renter, listing } = await scene();
      const delivered = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'DELIVERED');
      const paid = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(6), dayFromNow(7), 'PAID');

      expect((await act(renter.accessToken, delivered.id, 'confirm-return')).body.code).toBe('FORBIDDEN');
      expect((await act(owner.accessToken, paid.id, 'confirm-return')).body.code).toBe('INVALID_STATUS');
      const returned = await act(owner.accessToken, delivered.id, 'confirm-return');
      expect(returned.status).toBe(200);
      expect(returned.body).toMatchObject({ status: 'RETURNED', returnedAt: expect.stringMatching(/-05:00$/) });
      expect((await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: delivered.id } })).returnedAt).toBeInstanceOf(Date);

      const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'reservation', entityId: delivered.id } });
      expect(events.map((e) => e.metadata)).toEqual([{ from: 'DELIVERED', to: 'RETURNED' }]);
      expect(events[0].actorId).toBe(owner.id);
    });
  });
});
