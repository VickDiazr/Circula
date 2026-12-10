import { randomBytes, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { MemoryStorageDriver } from '../src/storage/memory-storage.driver.js';
import { StoragePort } from '../src/storage/storage.port.js';
import { bearer, createListingRow, createReservationRow, createTestApp, dayFromNow, pngBuffer, TestContext } from './helpers.js';

describe('Publicaciones', () => {
  let ctx: TestContext;
  const run = randomUUID().slice(0, 8);

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const fields = (overrides: Record<string, string> = {}) => ({
    title: `Taladro ${run}`,
    description: 'Taladro de 750 W con juego de brocas.',
    pricePerDay: '20000',
    categoryId: '1',
    zoneId: '2',
    pickupAddress: 'Carrera 13 # 50-10, Bogotá',
    ...overrides,
  });

  async function post(token: string, body: Record<string, string>, images: { data: Buffer; name?: string }[]) {
    let req = ctx.http().post('/api/v1/listings').set(bearer(token));
    for (const [key, value] of Object.entries(body)) req = req.field(key, value);
    images.forEach((image, i) => {
      req = req.attach('images', image.data, image.name ?? `foto-${i}.png`);
    });
    return req;
  }

  describe('crear', () => {
    it('guarda las fotos sin metadatos, en orden, y devuelve el detalle con la dirección', async () => {
      const owner = await ctx.registerAndVerify();
      const withGps = await sharp({ create: { width: 80, height: 60, channels: 3, background: '#aa3300' } })
        .jpeg()
        .withExif({ IFD0: { Copyright: 'secreto' }, IFD3: { GPSLatitudeRef: 'N', GPSLongitudeRef: 'W' } })
        .toBuffer();
      expect((await sharp(withGps).metadata()).exif).toBeDefined();

      const response = await post(owner.accessToken, fields(), [
        { data: withGps, name: 'gps.jpg' },
        { data: await pngBuffer(), name: 'segunda.png' },
      ]);
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        title: `Taladro ${run}`,
        pricePerDay: 20000,
        category: { id: 1, name: 'Herramientas' },
        zone: { id: 2, name: 'Chapinero' },
        status: 'ACTIVE',
        busyDates: [],
        pickupAddress: 'Carrera 13 # 50-10, Bogotá',
        owner: { id: owner.id, name: 'Camila', type: 'PERSON' },
      });
      expect(response.body.images).toHaveLength(2);
      const withoutExpiry = (url: string) => url.replace(/\?expires=\d+$/, '');
      expect(withoutExpiry(response.body.coverImageUrl)).toBe(withoutExpiry(response.body.images[0]));

      const rows = await ctx.prisma.listingImage.findMany({ where: { listingId: response.body.id }, orderBy: { sortOrder: 'asc' } });
      expect(rows.map((r) => r.sortOrder)).toEqual([0, 1]);
      expect(rows[0].objectKey).toMatch(new RegExp(`^listings/${response.body.id}/[0-9a-f-]{36}\\.jpg$`));
      expect(rows[1].objectKey).toMatch(/\.png$/);

      const storage = ctx.app.get(StoragePort) as MemoryStorageDriver;
      for (const row of rows) {
        const stored = storage.objects.get(row.objectKey)!;
        const metadata = await sharp(stored.body).metadata();
        expect(metadata.exif).toBeUndefined();
        expect(metadata.icc).toBeUndefined();
      }
    });

    it('rechaza 0 fotos, 9 fotos, archivos que no son imagen y archivos de más de 1 MB', async () => {
      const owner = await ctx.registerAndVerify();
      const png = await pngBuffer();

      const none = await post(owner.accessToken, fields(), []);
      expect(none.status).toBe(400);
      expect(none.body.code).toBe('VALIDATION');

      const nine = await post(owner.accessToken, fields(), Array.from({ length: 9 }, () => ({ data: png })));
      expect(nine.status).toBe(400);
      expect(nine.body.code).toBe('VALIDATION');

      const text = await post(owner.accessToken, fields(), [{ data: Buffer.from('no soy una imagen'), name: 'a.png' }]);
      expect(text.status).toBe(400);
      expect(text.body.code).toBe('VALIDATION');

      const big = await post(owner.accessToken, fields(), [{ data: randomBytes(1024 * 1024 + 100), name: 'grande.jpg' }]);
      expect(big.status).toBe(400);
      expect(big.body.code).toBe('VALIDATION');

      const webp = await post(owner.accessToken, fields(), [{ data: await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).webp().toBuffer() }]);
      expect(webp.body.code).toBe('VALIDATION');

      expect(await ctx.prisma.listing.count({ where: { ownerId: owner.id } })).toBe(0);
    });

    it('valida los campos y que la categoría y la zona existan', async () => {
      const owner = await ctx.registerAndVerify();
      const png = await pngBuffer();
      const cases: Record<string, Record<string, string>> = {
        titulo: { title: 'x'.repeat(81) },
        descripcion: { description: 'x'.repeat(2001) },
        precioCero: { pricePerDay: '0' },
        precioDecimal: { pricePerDay: '10.5' },
        precioTexto: { pricePerDay: 'barato' },
        direccion: { pickupAddress: '  ' },
        categoria: { categoryId: '9999' },
        zona: { zoneId: '9999' },
      };
      for (const [name, change] of Object.entries(cases)) {
        const response = await post(owner.accessToken, fields(change), [{ data: png }]);
        expect({ name, status: response.status, code: response.body.code }).toEqual({ name, status: 400, code: 'VALIDATION' });
      }
      expect(await ctx.prisma.listing.count({ where: { ownerId: owner.id } })).toBe(0);
    });

    it('un moderador no puede publicar', async () => {
      const user = await ctx.registerAndVerify();
      await ctx.prisma.profile.update({ where: { id: user.id }, data: { role: 'MODERATOR' } });
      const token = (await ctx.http().post('/api/v1/auth/login').send({ email: user.email, password: 'ClaveSegura123' })).body.accessToken;
      const response = await post(token, fields(), [{ data: await pngBuffer() }]);
      expect(response.status).toBe(403);
      expect(response.body.code).toBe('FORBIDDEN');
    });

    it('si falla una subida, borra los objetos subidos y la publicación', async () => {
      const owner = await ctx.registerAndVerify();
      const storage = ctx.app.get(StoragePort) as MemoryStorageDriver;
      const original = storage.put.bind(storage);
      let calls = 0;
      storage.put = async (key, body, contentType) => {
        calls += 1;
        if (calls === 2) throw new Error('fallo de almacenamiento');
        return original(key, body, contentType);
      };
      const before = storage.objects.size;
      try {
        const png = await pngBuffer();
        const response = await post(owner.accessToken, fields(), [{ data: png }, { data: png }, { data: png }]);
        expect(response.status).toBe(500);
        expect(response.body.code).toBe('INTERNAL');
      } finally {
        storage.put = original;
      }
      expect(storage.objects.size).toBe(before);
      expect(await ctx.prisma.listing.count({ where: { ownerId: owner.id } })).toBe(0);
    });
  });

  describe('PLAN_LIMIT', () => {
    it('una persona solo puede tener una publicación activa', async () => {
      const owner = await ctx.registerAndVerify();
      const png = await pngBuffer();
      expect((await post(owner.accessToken, fields(), [{ data: png }])).status).toBe(201);
      const second = await post(owner.accessToken, fields({ title: 'Otra' }), [{ data: png }]);
      expect(second.status).toBe(409);
      expect(second.body.code).toBe('PLAN_LIMIT');
    });

    it('una empresa con plan FREE tiene una; con plan INICIAL, cinco', async () => {
      const business = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Taller', lastName: undefined });
      const png = await pngBuffer();
      expect((await post(business.accessToken, fields(), [{ data: png }])).status).toBe(201);
      expect((await post(business.accessToken, fields({ title: 'Dos' }), [{ data: png }])).body.code).toBe('PLAN_LIMIT');

      const inicial = await ctx.prisma.plan.findUniqueOrThrow({ where: { code: 'INICIAL' } });
      await ctx.prisma.business.update({ where: { profileId: business.id }, data: { planId: inicial.id } });
      for (let i = 0; i < 4; i++) expect((await post(business.accessToken, fields({ title: `Extra ${i}` }), [{ data: png }])).status).toBe(201);
      expect((await post(business.accessToken, fields({ title: 'Seis' }), [{ data: png }])).body.code).toBe('PLAN_LIMIT');
    });

    it('un plan sin límite no restringe', async () => {
      const business = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Grande', lastName: undefined });
      const avanzado = await ctx.prisma.plan.findUniqueOrThrow({ where: { code: 'AVANZADO' } });
      await ctx.prisma.business.update({ where: { profileId: business.id }, data: { planId: avanzado.id } });
      for (let i = 0; i < 7; i++) await createListingRow(ctx, business.id, { title: `Ilimitada ${i}` });
      const created = await post(business.accessToken, fields(), [{ data: await pngBuffer() }]);
      expect(created.status).toBe(201);
    });

    it('al reactivar una publicación pausada también aplica el límite', async () => {
      const owner = await ctx.registerAndVerify();
      const paused = await createListingRow(ctx, owner.id, { status: 'PAUSED', title: 'Pausada' });
      await createListingRow(ctx, owner.id, { title: 'Activa' });
      const response = await ctx.http().patch(`/api/v1/listings/${paused.id}/activate`).set(bearer(owner.accessToken));
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('PLAN_LIMIT');
    });

    it('dos publicaciones simultáneas de una persona: solo una entra', async () => {
      const owner = await ctx.registerAndVerify();
      const png = await pngBuffer();
      const results = await Promise.all([
        post(owner.accessToken, fields({ title: 'A' }), [{ data: png }]),
        post(owner.accessToken, fields({ title: 'B' }), [{ data: png }]),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await ctx.prisma.listing.count({ where: { ownerId: owner.id, status: 'ACTIVE' } })).toBe(1);
    });
  });

  describe('búsqueda y detalle', () => {
    it('filtra por título, categoría y zona, ordena por recientes y pagina', async () => {
      const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Tienda', lastName: undefined });
      const token = `Zeta${run}`;
      const old = await createListingRow(ctx, owner.id, { title: `${token} antigua`, createdAt: new Date('2026-01-01T00:00:00Z'), categoryId: 2, zoneId: 3 });
      const mid = await createListingRow(ctx, owner.id, { title: `${token} media`, createdAt: new Date('2026-06-01T00:00:00Z'), categoryId: 2, zoneId: 4 });
      const recent = await createListingRow(ctx, owner.id, { title: `${token} reciente`, createdAt: new Date('2026-11-01T00:00:00Z'), categoryId: 1, zoneId: 3 });
      await createListingRow(ctx, owner.id, { title: `${token} pausada`, status: 'PAUSED' });
      await createListingRow(ctx, owner.id, { title: `${token} borrada`, status: 'DELETED' });
      await ctx.prisma.listingImage.create({ data: { listingId: recent.id, objectKey: `listings/${recent.id}/c.png`, sortOrder: 0 } });

      const viewer = await ctx.registerAndVerify();
      const get = (query: string) => ctx.http().get(`/api/v1/listings?${query}`).set(bearer(viewer.accessToken));

      const all = await get(`q=${token.toLowerCase()}`);
      expect(all.status).toBe(200);
      expect(all.body).toMatchObject({ page: 1, pageSize: 20, total: 3 });
      expect(all.body.items.map((i: { id: number }) => i.id)).toEqual([recent.id, mid.id, old.id]);
      expect(all.body.items[0]).toEqual({
        id: recent.id,
        title: `${token} reciente`,
        pricePerDay: 20000,
        category: { id: 1, name: 'Herramientas' },
        zone: { id: 3, name: 'Santa Fe' },
        coverImageUrl: expect.stringContaining(`listings/${recent.id}/c.png`),
        owner: { id: owner.id, name: 'Tienda', type: 'BUSINESS' },
      });
      expect(all.body.items[1].coverImageUrl).toBeNull();

      expect((await get(`q=${token}&categoryId=2`)).body.items.map((i: { id: number }) => i.id)).toEqual([mid.id, old.id]);
      expect((await get(`q=${token}&zoneId=3`)).body.total).toBe(2);
      expect((await get(`q=${token}&categoryId=1&zoneId=4`)).body.total).toBe(0);

      const page2 = await get(`q=${token}&page=2&pageSize=2`);
      expect(page2.body).toMatchObject({ page: 2, pageSize: 2, total: 3 });
      expect(page2.body.items.map((i: { id: number }) => i.id)).toEqual([old.id]);

      const empty = await get(`q=&categoryId=&zoneId=&page=&pageSize=&`);
      expect(empty.status).toBe(200);
      expect(empty.body.pageSize).toBe(20);
    });

    it('busca sin importar mayúsculas ni tildes y con todas las palabras en cualquier orden', async () => {
      const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Tienda', lastName: undefined });
      const token = `Qx${run}`;
      const luces = await createListingRow(ctx, owner.id, { title: `Kit de luces para fotografía ${token}` });
      const mezcladora = await createListingRow(ctx, owner.id, { title: `Mezcladora de concreto ${token}` });
      const viewer = await ctx.registerAndVerify();
      const ids = async (q: string) => {
        const response = await ctx.http().get('/api/v1/listings').query({ q }).set(bearer(viewer.accessToken));
        expect(response.status).toBe(200);
        return response.body.items.map((i: { id: number }) => i.id);
      };

      expect(await ids(`fotografia ${token}`)).toEqual([luces.id]);
      expect(await ids(`FOTOGRAFÍA`)).toContain(luces.id);
      expect(await ids(`MEZCLADORA concreto ${token}`)).toEqual([mezcladora.id]);
      expect(await ids(`concreto   mezcladora ${token}`)).toEqual([mezcladora.id]);
      expect(await ids(`mezcladora fotografia ${token}`)).toEqual([]);
      expect(await ids(`%`)).toEqual([]);
      expect(await ids(`_`)).toEqual([]);
      expect(await ids(`palabrainexistente${run}`)).toEqual([]);
    });

    it('valida la paginación y exige sesión', async () => {
      const viewer = await ctx.registerAndVerify();
      for (const query of ['pageSize=51', 'pageSize=0', 'page=0', 'categoryId=abc']) {
        const response = await ctx.http().get(`/api/v1/listings?${query}`).set(bearer(viewer.accessToken));
        expect({ query, status: response.status, code: response.body.code }).toEqual({ query, status: 400, code: 'VALIDATION' });
      }
      expect((await ctx.http().get('/api/v1/listings')).status).toBe(401);
    });

    it('el detalle muestra busyDates y solo el dueño ve la dirección', async () => {
      const owner = await ctx.registerAndVerify();
      const renter = await ctx.registerAndVerify();
      const listing = await createListingRow(ctx, owner.id, { title: 'Con fechas' });
      await createReservationRow(ctx, listing.id, renter.id, '2027-03-10', '2027-03-12', 'ACCEPTED');
      await createReservationRow(ctx, listing.id, renter.id, '2027-03-20', '2027-03-20', 'PAID');
      await createReservationRow(ctx, listing.id, renter.id, '2027-04-01', '2027-04-02', 'PAYMENT_PENDING');
      await createReservationRow(ctx, listing.id, renter.id, '2027-04-10', '2027-04-11', 'DELIVERED');
      for (const status of ['PENDING', 'REJECTED', 'CANCELLED', 'EXPIRED', 'RETURNED', 'COMPLETED'] as const) {
        await createReservationRow(ctx, listing.id, renter.id, '2027-05-01', '2027-05-02', status);
      }

      const asRenter = await ctx.http().get(`/api/v1/listings/${listing.id}`).set(bearer(renter.accessToken));
      expect(asRenter.status).toBe(200);
      expect(asRenter.body.busyDates).toEqual([
        { startDate: '2027-03-10', endDate: '2027-03-12' },
        { startDate: '2027-03-20', endDate: '2027-03-20' },
        { startDate: '2027-04-01', endDate: '2027-04-02' },
        { startDate: '2027-04-10', endDate: '2027-04-11' },
      ]);
      expect(asRenter.body).not.toHaveProperty('pickupAddress');
      expect(JSON.stringify(asRenter.body)).not.toContain('renter');

      const asOwner = await ctx.http().get(`/api/v1/listings/${listing.id}`).set(bearer(owner.accessToken));
      expect(asOwner.body.pickupAddress).toBe('Carrera 13 # 50-10, Bogotá');
    });

    it('visibilidad: PAUSED se ve, DELETED y WITHDRAWN solo el dueño, y un id inexistente da NOT_FOUND', async () => {
      const owner = await ctx.registerAndVerify();
      const other = await ctx.registerAndVerify();
      const paused = await createListingRow(ctx, owner.id, { status: 'PAUSED' });
      const deleted = await createListingRow(ctx, owner.id, { status: 'DELETED' });
      const withdrawn = await createListingRow(ctx, owner.id, { status: 'WITHDRAWN' });
      const get = (id: number | string, token: string) => ctx.http().get(`/api/v1/listings/${id}`).set(bearer(token));

      expect((await get(paused.id, other.accessToken)).body.status).toBe('PAUSED');
      for (const listing of [deleted, withdrawn]) {
        expect((await get(listing.id, other.accessToken)).body.code).toBe('NOT_FOUND');
        expect((await get(listing.id, owner.accessToken)).status).toBe(200);
      }
      expect((await get(999999, other.accessToken)).status).toBe(404);
      expect((await get('abc', other.accessToken)).body.code).toBe('NOT_FOUND');
    });
  });

  describe('gestión', () => {
    it('GET /me/listings lista las propias sin las DELETED', async () => {
      const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Mis cosas', lastName: undefined });
      const a = await createListingRow(ctx, owner.id, { title: 'A', createdAt: new Date('2026-01-01T00:00:00Z') });
      const b = await createListingRow(ctx, owner.id, { title: 'B', status: 'PAUSED', createdAt: new Date('2026-02-01T00:00:00Z') });
      await createListingRow(ctx, owner.id, { title: 'C', status: 'DELETED' });
      const response = await ctx.http().get('/api/v1/me/listings').set(bearer(owner.accessToken));
      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { id: b.id, title: 'B', pricePerDay: 20000, status: 'PAUSED', coverImageUrl: null, createdAt: expect.stringMatching(/-05:00$/) },
        { id: a.id, title: 'A', pricePerDay: 20000, status: 'ACTIVE', coverImageUrl: null, createdAt: expect.stringMatching(/-05:00$/) },
      ]);
    });

    it('pausar y activar: solo el dueño y con el estado correcto', async () => {
      const owner = await ctx.registerAndVerify();
      const other = await ctx.registerAndVerify();
      const listing = await createListingRow(ctx, owner.id);
      const call = (action: string, token: string, id = listing.id) => ctx.http().patch(`/api/v1/listings/${id}/${action}`).set(bearer(token));

      expect((await call('pause', other.accessToken)).body.code).toBe('FORBIDDEN');
      expect((await call('pause', owner.accessToken, 999999)).body.code).toBe('NOT_FOUND');
      expect((await call('activate', owner.accessToken)).body.code).toBe('INVALID_STATUS');

      const paused = await call('pause', owner.accessToken);
      expect(paused.status).toBe(200);
      expect(paused.body).toMatchObject({ status: 'PAUSED', pickupAddress: expect.any(String) });
      expect((await call('pause', owner.accessToken)).body.code).toBe('INVALID_STATUS');

      const activated = await call('activate', owner.accessToken);
      expect(activated.status).toBe(200);
      expect(activated.body.status).toBe('ACTIVE');
    });

    it('eliminar: borrado lógico, rechaza las PENDING y avisa a quien alquila', async () => {
      const owner = await ctx.registerAndVerify();
      const renter = await ctx.registerAndVerify();
      const other = await ctx.registerAndVerify();
      const listing = await createListingRow(ctx, owner.id, { title: 'Para borrar' });
      const pending = await createReservationRow(ctx, listing.id, renter.id, '2027-06-01', '2027-06-02', 'PENDING');
      const done = await createReservationRow(ctx, listing.id, renter.id, '2027-07-01', '2027-07-02', 'COMPLETED');

      expect((await ctx.http().delete(`/api/v1/listings/${listing.id}`).set(bearer(other.accessToken))).body.code).toBe('FORBIDDEN');

      const response = await ctx.http().delete(`/api/v1/listings/${listing.id}`).set(bearer(owner.accessToken));
      expect(response.status).toBe(204);
      expect((await ctx.prisma.listing.findUniqueOrThrow({ where: { id: listing.id } })).status).toBe('DELETED');
      expect((await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: pending.id } })).status).toBe('REJECTED');
      expect((await ctx.prisma.reservation.findUniqueOrThrow({ where: { id: done.id } })).status).toBe('COMPLETED');
      expect(ctx.mails.some((m) => m.to === renter.email && m.subject.includes('rechazada'))).toBe(true);

      const again = await ctx.http().delete(`/api/v1/listings/${listing.id}`).set(bearer(owner.accessToken));
      expect(again.status).toBe(404);
    });

    it('eliminar con reservas en curso responde ACTIVE_RENTAL', async () => {
      const owner = await ctx.registerAndVerify();
      const renter = await ctx.registerAndVerify();
      const listing = await createListingRow(ctx, owner.id);
      await createReservationRow(ctx, listing.id, renter.id, dayFromNow(5), dayFromNow(6), 'PAID');
      const response = await ctx.http().delete(`/api/v1/listings/${listing.id}`).set(bearer(owner.accessToken));
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('ACTIVE_RENTAL');
      expect((await ctx.prisma.listing.findUniqueOrThrow({ where: { id: listing.id } })).status).toBe('ACTIVE');
    });
  });
});
