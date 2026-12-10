import { TasksService } from '../src/tasks/tasks.service.js';
import { createListingRow, createReservationRow, createTestApp, dayFromNow, TestContext } from './helpers.js';

describe('Tareas programadas', () => {
  let ctx: TestContext;
  let tasks: TasksService;

  beforeAll(async () => {
    ctx = await createTestApp();
    tasks = ctx.app.get(TasksService);
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  async function scene() {
    const owner = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Taller', lastName: undefined });
    const renter = await ctx.registerAndVerify();
    const listing = await createListingRow(ctx, owner.id, { title: 'Sierra circular' });
    return { owner, renter, listing };
  }

  const statusOf = async (id: number) => (await ctx.prisma.reservation.findUniqueOrThrow({ where: { id } })).status;
  const past = () => new Date(Date.now() - 60_000);
  const future = () => new Date(Date.now() + 3_600_000);
  const dayAt = (value: string, hour: number) => new Date(`${value}T${String(hour).padStart(2, '0')}:00:00Z`);

  it('la tarea programada respeta SCHEDULER_ENABLED', async () => {
    const { listing, renter } = await scene();
    const row = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'PENDING', { expiresAt: past() });
    await tasks.runScheduled();
    expect(await statusOf(row.id)).toBe('PENDING');
    await tasks.runAll();
    expect(await statusOf(row.id)).toBe('EXPIRED');
  });

  it('las PENDING vencidas pasan a EXPIRED, avisan a las dos partes y no se procesan dos veces', async () => {
    const { owner, renter, listing } = await scene();
    const expired = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'PENDING', { expiresAt: past() });
    const alive = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(6), dayFromNow(7), 'PENDING', { expiresAt: future() });
    const accepted = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(9), dayFromNow(10), 'ACCEPTED', { expiresAt: future() });

    const before = ctx.mails.length;
    const processed = await tasks.expirePending();
    expect(processed).toBeGreaterThanOrEqual(1);
    expect(await statusOf(expired.id)).toBe('EXPIRED');
    expect(await statusOf(alive.id)).toBe('PENDING');
    expect(await statusOf(accepted.id)).toBe('ACCEPTED');

    const sent = ctx.mails.slice(before).filter((m) => m.subject.includes('venció'));
    expect(sent.map((m) => m.to).sort()).toEqual([owner.email, renter.email].sort());
    const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'reservation', entityId: expired.id } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actorId: null, metadata: { from: 'PENDING', to: 'EXPIRED' } });

    const mailsAfterFirst = ctx.mails.length;
    expect(await tasks.expirePending()).toBe(0);
    expect(ctx.mails.length).toBe(mailsAfterFirst);
    expect(await ctx.prisma.eventLog.count({ where: { entity: 'reservation', entityId: expired.id } })).toBe(1);
  });

  it('las ACCEPTED vencidas pasan a EXPIRED, salvo que haya un pago PENDING', async () => {
    const { listing, renter } = await scene();
    const plain = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'ACCEPTED', { expiresAt: past() });
    const withPayment = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(6), dayFromNow(7), 'ACCEPTED', { expiresAt: past() });
    await ctx.prisma.payment.create({
      data: { purpose: 'RESERVATION', reservationId: withPayment.id, amount: 20000, status: 'PENDING', idempotencyKey: `k-${withPayment.id}-${Date.now()}` },
    });
    const notYet = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(9), dayFromNow(10), 'ACCEPTED', { expiresAt: future() });

    expect(await tasks.expireAccepted()).toBeGreaterThanOrEqual(1);
    expect(await statusOf(plain.id)).toBe('EXPIRED');
    expect(await statusOf(withPayment.id)).toBe('ACCEPTED');
    expect(await statusOf(notYet.id)).toBe('ACCEPTED');
    expect(await tasks.expireAccepted()).toBe(0);
    const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'reservation', entityId: plain.id } });
    expect(events[0].metadata).toEqual({ from: 'ACCEPTED', to: 'EXPIRED' });
  });

  it('PAID, DELIVERED y RETURNED pasan a COMPLETED pasado el plazo, hora de Colombia', async () => {
    const { listing, renter } = await scene();
    const [paid, delivered, returned] = [
      await createReservationRow(ctx, listing.id, renter.id, '2020-02-01', '2020-02-01', 'PAID'),
      await createReservationRow(ctx, listing.id, renter.id, '2020-02-02', '2020-02-02', 'DELIVERED'),
      await createReservationRow(ctx, listing.id, renter.id, '2020-02-03', '2020-02-03', 'RETURNED'),
    ];

    expect(await tasks.completeFinished(dayAt('2020-02-04', 4))).toBe(0);
    expect(await statusOf(paid.id)).toBe('PAID');

    expect(await tasks.completeFinished(dayAt('2020-02-04', 6))).toBe(1);
    expect(await statusOf(paid.id)).toBe('COMPLETED');
    expect(await statusOf(delivered.id)).toBe('DELIVERED');
    expect(await statusOf(returned.id)).toBe('RETURNED');

    expect(await tasks.completeFinished(dayAt('2020-02-05', 6))).toBe(1);
    expect(await statusOf(delivered.id)).toBe('COMPLETED');
    expect(await tasks.completeFinished(dayAt('2020-02-06', 6))).toBe(1);
    expect(await statusOf(returned.id)).toBe('COMPLETED');
    expect(await tasks.completeFinished(dayAt('2020-02-06', 6))).toBe(0);
  });

  it('una reserva con reporte abierto no se completa, y se completa al resolverse; la segunda corrida no repite', async () => {
    const { owner, renter, listing } = await scene();
    const blocked = await createReservationRow(ctx, listing.id, renter.id, '2020-03-01', '2020-03-01', 'RETURNED');
    const inReview = await createReservationRow(ctx, listing.id, renter.id, '2020-03-02', '2020-03-02', 'RETURNED');
    const closedReport = await createReservationRow(ctx, listing.id, renter.id, '2020-03-03', '2020-03-03', 'RETURNED');
    const makeReport = (reservationId: number, status: 'OPEN' | 'IN_REVIEW' | 'REJECTED') =>
      ctx.prisma.report.create({ data: { type: 'DAMAGE', status, creatorId: owner.id, reportedId: renter.id, reservationId, description: 'Daño' } });
    const openReport = await makeReport(blocked.id, 'OPEN');
    await makeReport(inReview.id, 'IN_REVIEW');
    await makeReport(closedReport.id, 'REJECTED');

    const later = dayAt('2020-03-10', 12);
    await tasks.completeFinished(later);
    expect(await statusOf(blocked.id)).toBe('RETURNED');
    expect(await statusOf(inReview.id)).toBe('RETURNED');
    expect(await statusOf(closedReport.id)).toBe('COMPLETED');

    await ctx.prisma.report.update({ where: { id: openReport.id }, data: { status: 'ACCEPTED' } });
    expect(await tasks.completeFinished(later)).toBeGreaterThanOrEqual(1);
    expect(await statusOf(blocked.id)).toBe('COMPLETED');
    expect(await statusOf(inReview.id)).toBe('RETURNED');

    expect(await tasks.completeFinished(later)).toBe(0);
    const events = await ctx.prisma.eventLog.findMany({ where: { entity: 'reservation', entityId: blocked.id } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actorId: null, metadata: { from: 'RETURNED', to: 'COMPLETED' } });
  });

  it('dos ejecuciones simultáneas procesan cada fila una sola vez', async () => {
    const { listing, renter } = await scene();
    const row = await createReservationRow(ctx, listing.id, renter.id, dayFromNow(3), dayFromNow(4), 'PENDING', { expiresAt: past() });
    const before = ctx.mails.length;
    const [a, b] = await Promise.all([tasks.expirePending(), tasks.expirePending()]);
    expect(a + b).toBeGreaterThanOrEqual(1);
    expect(await ctx.prisma.eventLog.count({ where: { entity: 'reservation', entityId: row.id } })).toBe(1);
    expect(ctx.mails.slice(before).filter((m) => m.subject.includes('venció'))).toHaveLength(2);
  });
});
