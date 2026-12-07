import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { bearer, createTestApp, dayFromNow, pngBuffer, TestContext } from './helpers.js';

describe('Flujo completo', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('registro, publicación, solicitud, aceptación, pago, entrega, devolución y reporte de daño', async () => {
    const owner = await ctx.registerAndVerify({ name: 'Dueña', lastName: 'Gómez' });
    const renter = await ctx.registerAndVerify({ name: 'Camila', lastName: 'Torres' });

    const listing = await ctx
      .http()
      .post('/api/v1/listings')
      .set(bearer(owner.accessToken))
      .field('title', 'Taladro percutor')
      .field('description', 'Taladro de 750 W con juego de brocas.')
      .field('pricePerDay', '20000')
      .field('categoryId', '1')
      .field('zoneId', '2')
      .field('pickupAddress', 'Carrera 13 # 50-10, Bogotá')
      .attach('images', await pngBuffer(), 'foto.png');
    expect(listing.status).toBe(201);

    const requested = await ctx
      .http()
      .post('/api/v1/reservations')
      .set(bearer(renter.accessToken))
      .send({ listingId: listing.body.id, startDate: dayFromNow(1), endDate: dayFromNow(2), deliveryMethod: 'PICKUP' });
    expect(requested.status).toBe(201);
    expect(requested.body.amounts).toMatchObject({ days: 2, rentalAmount: 40000, policyCost: 4000, totalAmount: 44000 });
    const id = requested.body.id;

    const accepted = await ctx.http().post(`/api/v1/reservations/${id}/reply`).set(bearer(owner.accessToken)).send({ decision: 'ACCEPT' });
    expect(accepted.body.status).toBe('ACCEPTED');

    const paid = await ctx
      .http()
      .post(`/api/v1/reservations/${id}/payments`)
      .set(bearer(renter.accessToken))
      .set('Idempotency-Key', 'c8b4f0a6-6a52-4b8e-9d0f-0d6a0c3e5b11')
      .send({ simulateResult: 'APPROVE' });
    expect(paid.status).toBe(200);
    expect(paid.body.payment).toMatchObject({ status: 'APPROVED', amount: 44000 });
    expect(paid.body.reservation).toMatchObject({ status: 'PAID', pickupAddress: 'Carrera 13 # 50-10, Bogotá' });

    const delivered = await ctx.http().post(`/api/v1/reservations/${id}/confirm-delivery`).set(bearer(renter.accessToken));
    expect(delivered.body.status).toBe('DELIVERED');
    const returned = await ctx.http().post(`/api/v1/reservations/${id}/confirm-return`).set(bearer(owner.accessToken));
    expect(returned.body).toMatchObject({ status: 'RETURNED', commissionAmount: 0, payoutAmount: 40000 });

    const damage = await ctx
      .http()
      .post(`/api/v1/reservations/${id}/report`)
      .set(bearer(owner.accessToken))
      .field('type', 'DAMAGE')
      .field('description', 'La broca principal llegó rota.')
      .attach('images', await pngBuffer('#aa0000'), 'daño.png');
    expect(damage.status).toBe(201);
    expect(damage.body).toMatchObject({ type: 'DAMAGE', status: 'OPEN' });

    const mine = await ctx.http().get('/api/v1/me/reservations?as=renter').set(bearer(renter.accessToken));
    expect(mine.body[0]).toMatchObject({ id, status: 'RETURNED' });
  });

  it('Swagger documenta las 30 rutas del contrato', () => {
    const document = SwaggerModule.createDocument(ctx.app, new DocumentBuilder().setTitle('API').setVersion('1').build());
    const operations = Object.values(document.paths).flatMap((path) => ['get', 'post', 'patch', 'delete', 'put'].filter((method) => (path as Record<string, unknown>)[method]));
    expect(operations).toHaveLength(30);
    expect(Object.keys(document.paths)).toEqual(expect.arrayContaining(['/api/v1/webhooks/payments', '/api/v1/me/subscription', '/api/v1/reservations/{id}/report']));
  });
});
