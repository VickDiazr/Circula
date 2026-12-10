import { createTestApp, PASSWORD, TestContext } from './helpers.js';

describe('Eliminación de cuenta', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const remove = (token: string, password: string) =>
    ctx.http().post('/api/v1/auth/delete-account').set('Authorization', `Bearer ${token}`).send({ password });

  async function listingFor(ownerId: number, title = 'Taladro') {
    const category = await ctx.prisma.category.findFirstOrThrow();
    const zone = await ctx.prisma.zone.findFirstOrThrow();
    return ctx.prisma.listing.create({
      data: { ownerId, categoryId: category.id, zoneId: zone.id, title, description: 'Descripción', pricePerDay: 20000, pickupAddress: 'Calle 1 # 2-3' },
    });
  }

  const reservationFor = (listingId: number, renterId: number, status: 'PENDING' | 'PAID', day: number) =>
    ctx.prisma.reservation.create({
      data: {
        listingId,
        renterId,
        status,
        startDate: new Date(Date.UTC(2027, 0, day)),
        endDate: new Date(Date.UTC(2027, 0, day)),
        pricePerDay: 20000,
        rentalAmount: 20000,
        totalAmount: 20000,
      },
    });

  it('rechaza una contraseña incorrecta', async () => {
    const user = await ctx.registerAndVerify();
    const response = await remove(user.accessToken, 'otra-clave-123');
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_PASSWORD');
  });

  it('anonimiza la cuenta, revoca los tokens y el token deja de servir', async () => {
    const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Taller Uno', lastName: undefined });
    const renter = await ctx.registerAndVerify();
    const ownerListing = await listingFor(owner.id);
    const pending = await reservationFor(ownerListing.id, renter.id, 'PENDING', 10);
    const renterOwnListing = await listingFor(renter.id, 'Bicicleta');
    await ctx.prisma.person.update({ where: { profileId: renter.id }, data: { nationalId: `CC${renter.id}` } });
    await ctx.prisma.business.update({ where: { profileId: owner.id }, data: { nit: `NIT${owner.id}` } });
    await ctx.prisma.profile.update({ where: { id: renter.id }, data: { avatarKey: `avatars/${renter.id}/x.jpg` } });

    const renterDeleted = await remove(renter.accessToken, PASSWORD);
    expect(renterDeleted.status).toBe(204);
    expect(renterDeleted.text).toBe('');

    const profile = await ctx.prisma.profile.findUniqueOrThrow({ where: { id: renter.id }, include: { person: true } });
    expect(profile).toMatchObject({
      name: 'Cuenta eliminada',
      email: `deleted-${renter.id}@circula.invalid`,
      status: 'DELETED',
      avatarKey: null,
      failedLoginAttempts: 0,
    });
    expect(profile.deletedAt).toBeInstanceOf(Date);
    expect(profile.person).toMatchObject({ lastName: '', nationalId: null });
    expect(profile.passwordHash).toMatch(/^\$argon2id\$/);

    const tokens = await ctx.prisma.refreshToken.findMany({ where: { profileId: renter.id } });
    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens.every((t) => t.revokedAt !== null)).toBe(true);

    expect((await ctx.prisma.listing.findUniqueOrThrow({ where: { id: renterOwnListing.id } })).status).toBe('DELETED');
    expect((await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: pending.id } })).status).toBe('CANCELLED');

    expect((await ctx.http().get('/api/v1/me').set('Authorization', `Bearer ${renter.accessToken}`)).status).toBe(401);
    expect((await ctx.http().post('/api/v1/auth/refresh').send({ refreshToken: renter.refreshToken })).status).toBe(401);
    const relogin = await ctx.http().post('/api/v1/auth/login').send({ email: renter.email, password: PASSWORD });
    expect(relogin.body.code).toBe('INVALID_CREDENTIALS');

    const events = await ctx.prisma.eventLog.findMany({ where: { actorId: renter.id, action: 'ACCOUNT_DELETED' } });
    expect(events).toHaveLength(1);
  });

  it('las solicitudes PENDING que recibe el dueño pasan a REJECTED y sus publicaciones a DELETED', async () => {
    const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Taller Dos', lastName: undefined });
    const renter = await ctx.registerAndVerify();
    const listing = await listingFor(owner.id);
    const pending = await reservationFor(listing.id, renter.id, 'PENDING', 12);
    await ctx.prisma.business.update({ where: { profileId: owner.id }, data: { nit: `NIT${owner.id}` } });

    expect((await remove(owner.accessToken, PASSWORD)).status).toBe(204);

    expect((await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: pending.id } })).status).toBe('REJECTED');
    expect((await ctx.prisma.listing.findUniqueOrThrow({ where: { id: listing.id } })).status).toBe('DELETED');
    const business = await ctx.prisma.business.findUniqueOrThrow({ where: { profileId: owner.id } });
    expect(business.nit).toBeNull();
  });

  it('con reservas activas, como quien alquila o como dueño, responde ACTIVE_RENTAL y no cambia nada', async () => {
    const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Taller Tres', lastName: undefined });
    const renter = await ctx.registerAndVerify();
    const listing = await listingFor(owner.id);
    await reservationFor(listing.id, renter.id, 'PAID', 15);

    for (const user of [owner, renter]) {
      const response = await remove(user.accessToken, PASSWORD);
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('ACTIVE_RENTAL');
    }
    const profile = await ctx.prisma.profile.findUniqueOrThrow({ where: { id: renter.id } });
    expect(profile.status).toBe('ACTIVE');
    expect((await ctx.http().get('/api/v1/me').set('Authorization', `Bearer ${renter.accessToken}`)).status).toBe(200);
  });
});
