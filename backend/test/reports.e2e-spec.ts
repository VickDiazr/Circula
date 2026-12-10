import sharp from 'sharp';
import { MemoryStorageDriver } from '../src/storage/memory-storage.driver.js';
import { StoragePort } from '../src/storage/storage.port.js';
import { bearer, createListingRow, createReservationRow, createTestApp, dayFromNow, pngBuffer, TestContext } from './helpers.js';

describe('Reportes', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  type Status = 'PAID' | 'DELIVERED' | 'RETURNED' | 'PENDING';

  async function scene(status: Status, startOffset = -5, endOffset = -3) {
    const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Taller', lastName: undefined });
    const renter = await ctx.registerAndVerify();
    const listing = await createListingRow(ctx, owner.id, { title: 'Sierra circular' });
    const reservation = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(startOffset), dayFromNow(endOffset), status);
    return { owner, renter, reservation };
  }

  const report = (token: string, id: number, type: string, description: string | null = 'Descripción del problema', images: Buffer[] = []) => {
    let req = ctx.http().post(`/api/v1/reservations/${id}/report`).set(bearer(token)).field('type', type);
    if (description !== null) req = req.field('description', description);
    images.forEach((image, i) => {
      req = req.attach('images', image, `foto-${i}.png`);
    });
    return req;
  };

  it('DAMAGE: solo el dueño y solo en RETURNED', async () => {
    const { owner, renter, reservation } = await scene('RETURNED');
    const before = ctx.mails.length;
    expect((await report(renter.accessToken, reservation.id, 'DAMAGE')).body.code).toBe('FORBIDDEN');
    const created = await report(owner.accessToken, reservation.id, 'DAMAGE');
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: expect.any(Number), type: 'DAMAGE', status: 'OPEN', createdAt: expect.stringMatching(/-05:00$/) });
    const row = await ctx.prisma.report.findUniqueOrThrow({ where: { id: created.body.id } });
    expect(row).toMatchObject({ creatorId: owner.id, reportedId: renter.id, reservationId: reservation.id, listingId: null });
    expect(ctx.mails.slice(before).some((m) => m.to === renter.email && m.subject.includes('reporte'))).toBe(true);
    const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'report', entityId: created.body.id } });
    expect(events[0]).toMatchObject({ action: 'REPORT_CREATED', actorId: owner.id, metadata: { type: 'DAMAGE', reservationId: reservation.id } });

    const delivered = await scene('DELIVERED');
    const wrong = await report(delivered.owner.accessToken, delivered.reservation.id, 'DAMAGE');
    expect(wrong.status).toBe(409);
    expect(wrong.body.code).toBe('INVALID_STATUS');
  });

  it('NOT_RETURNED: el dueño, en PAID o DELIVERED con el día de fin terminado', async () => {
    for (const status of ['PAID', 'DELIVERED'] as const) {
      const { owner, renter, reservation } = await scene(status);
      expect((await report(renter.accessToken, reservation.id, 'NOT_RETURNED')).body.code).toBe('FORBIDDEN');
      const created = await report(owner.accessToken, reservation.id, 'NOT_RETURNED');
      expect({ status, http: created.status }).toEqual({ status, http: 201 });
      expect((await ctx.prisma.report.findUniqueOrThrow({ where: { id: created.body.id } })).reportedId).toBe(renter.id);
    }
    const early = await scene('DELIVERED', -1, 5);
    expect((await report(early.owner.accessToken, early.reservation.id, 'NOT_RETURNED')).body.code).toBe('INVALID_STATUS');
    const returned = await scene('RETURNED');
    expect((await report(returned.owner.accessToken, returned.reservation.id, 'NOT_RETURNED')).body.code).toBe('INVALID_STATUS');
  });

  it('NOT_DELIVERED: quien alquila, en PAID con el día de inicio terminado', async () => {
    const { owner, renter, reservation } = await scene('PAID');
    expect((await report(owner.accessToken, reservation.id, 'NOT_DELIVERED')).body.code).toBe('FORBIDDEN');
    const created = await report(renter.accessToken, reservation.id, 'NOT_DELIVERED');
    expect(created.status).toBe(201);
    expect((await ctx.prisma.report.findUniqueOrThrow({ where: { id: created.body.id } })).reportedId).toBe(owner.id);

    const future = await scene('PAID', 3, 5);
    expect((await report(future.renter.accessToken, future.reservation.id, 'NOT_DELIVERED')).body.code).toBe('INVALID_STATUS');
    const delivered = await scene('DELIVERED');
    expect((await report(delivered.renter.accessToken, delivered.reservation.id, 'NOT_DELIVERED')).body.code).toBe('INVALID_STATUS');
  });

  it('NOT_AS_DESCRIBED: quien alquila, en DELIVERED', async () => {
    const { owner, renter, reservation } = await scene('DELIVERED');
    expect((await report(owner.accessToken, reservation.id, 'NOT_AS_DESCRIBED')).body.code).toBe('FORBIDDEN');
    expect((await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED')).status).toBe(201);
    const paid = await scene('PAID');
    expect((await report(paid.renter.accessToken, paid.reservation.id, 'NOT_AS_DESCRIBED')).body.code).toBe('INVALID_STATUS');
  });

  it('REPORT_EXISTS mientras haya un reporte del mismo tipo abierto o en revisión', async () => {
    const { owner, renter, reservation } = await scene('DELIVERED');
    const first = await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED');
    const second = await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED');
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('REPORT_EXISTS');

    await ctx.prisma.report.update({ where: { id: first.body.id }, data: { status: 'IN_REVIEW' } });
    expect((await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED')).body.code).toBe('REPORT_EXISTS');

    await ctx.prisma.report.update({ where: { id: first.body.id }, data: { status: 'REJECTED' } });
    expect((await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED')).status).toBe(201);
    expect((await report(owner.accessToken, reservation.id, 'NOT_RETURNED')).status).toBe(201);
  });

  it('dos reportes simultáneos del mismo tipo: solo uno se crea', async () => {
    const { renter, reservation } = await scene('DELIVERED');
    const results = await Promise.all([
      report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED'),
      report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('valida el cuerpo y los participantes', async () => {
    const { renter, reservation } = await scene('DELIVERED');
    const stranger = await ctx.registerAndVerify();
    expect((await report(stranger.accessToken, reservation.id, 'NOT_AS_DESCRIBED')).body.code).toBe('FORBIDDEN');
    expect((await report(renter.accessToken, 999999, 'NOT_AS_DESCRIBED')).status).toBe(404);
    expect((await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED', null)).body.code).toBe('VALIDATION');
    expect((await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED', '   ')).body.code).toBe('VALIDATION');
    expect((await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED', 'x'.repeat(2001))).body.code).toBe('VALIDATION');
    expect((await report(renter.accessToken, reservation.id, 'LISTING')).body.code).toBe('VALIDATION');
    expect((await report(renter.accessToken, reservation.id, 'OTRO')).body.code).toBe('VALIDATION');
    expect(await ctx.prisma.report.count({ where: { reservationId: reservation.id } })).toBe(0);
  });

  it('guarda las fotos en report_image, sin metadatos, y rechaza 9 o archivos inválidos', async () => {
    const { renter, reservation } = await scene('DELIVERED');
    const withExif = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#aa0000' } })
      .jpeg()
      .withExif({ IFD0: { Copyright: 'secreto' } })
      .toBuffer();
    const png = await pngBuffer();

    const created = await report(renter.accessToken, reservation.id, 'NOT_AS_DESCRIBED', 'Con fotos', [withExif, png]);
    expect(created.status).toBe(201);
    const images = await ctx.prisma.reportImage.findMany({ where: { reportId: created.body.id }, orderBy: { sortOrder: 'asc' } });
    expect(images.map((i) => i.sortOrder)).toEqual([0, 1]);
    expect(images[0].objectKey).toMatch(new RegExp(`^reports/${created.body.id}/[0-9a-f-]{36}\\.jpg$`));
    const storage = ctx.app.get(StoragePort) as MemoryStorageDriver;
    for (const image of images) expect((await sharp(storage.objects.get(image.objectKey)!.body).metadata()).exif).toBeUndefined();

    const other = await scene('DELIVERED');
    const nine = await report(other.renter.accessToken, other.reservation.id, 'NOT_AS_DESCRIBED', 'Muchas', Array.from({ length: 9 }, () => png));
    expect(nine.status).toBe(400);
    expect(nine.body.code).toBe('VALIDATION');
    const notImage = await report(other.renter.accessToken, other.reservation.id, 'NOT_AS_DESCRIBED', 'Texto', [Buffer.from('no soy imagen')]);
    expect(notImage.body.code).toBe('VALIDATION');
    expect(await ctx.prisma.report.count({ where: { reservationId: other.reservation.id } })).toBe(0);
  });
});
