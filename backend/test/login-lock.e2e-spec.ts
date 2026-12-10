import { AppConfig } from '../src/config/config.js';
import { APP_CONFIG } from '../src/config/config.module.js';
import { createTestApp, PASSWORD, TestContext, uniqueEmail } from './helpers.js';

describe('Bloqueo de login', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const login = (email: string, password: string) => ctx.http().post('/api/v1/auth/login').send({ email, password });

  it('bloquea la cuenta al tercer fallo y el cuarto intento da ACCOUNT_LOCKED sin revisar la clave', async () => {
    const { email, id } = await ctx.registerAndVerify();

    const first = await login(email, 'incorrecta1');
    expect(first.status).toBe(401);
    expect(first.body).toEqual({ code: 'INVALID_CREDENTIALS', message: expect.any(String), details: { attemptsLeft: 2 } });
    expect((await login(email, 'incorrecta2')).body.details).toEqual({ attemptsLeft: 1 });

    const third = await login(email, 'incorrecta3');
    expect(third.status).toBe(401);
    expect(third.body.code).toBe('INVALID_CREDENTIALS');
    expect(third.body.details).toEqual({ attemptsLeft: 0 });

    const locked = await login(email, PASSWORD);
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe('ACCOUNT_LOCKED');
    expect(locked.body.details.retryAfter).toBeGreaterThan(0);
    expect(locked.body.details.retryAfter).toBeLessThanOrEqual(900);
    expect(locked.headers['retry-after']).toBe(String(locked.body.details.retryAfter));

    const actions = (await ctx.prisma.eventLog.findMany({ where: { actorId: id }, orderBy: { id: 'asc' } })).map((e) => e.action);
    expect(actions).toEqual(['REGISTER', 'EMAIL_VERIFIED', 'LOGIN_FAILED', 'LOGIN_FAILED', 'LOGIN_LOCKED']);
  });

  it('bloquea la cuenta aunque los fallos lleguen en paralelo', async () => {
    const { email, id } = await ctx.registerAndVerify();
    const responses = await Promise.all(Array.from({ length: 10 }, () => login(email, 'incorrecta')));
    const failed = responses.filter((r) => r.status === 401);
    const locked = responses.filter((r) => r.status === 429);
    expect(failed.length + locked.length).toBe(10);
    expect(failed.every((r) => r.body.code === 'INVALID_CREDENTIALS')).toBe(true);
    expect(locked.every((r) => r.body.code === 'ACCOUNT_LOCKED')).toBe(true);
    expect(failed.length).toBeGreaterThanOrEqual(3);
    const lefts = failed.map((r) => r.body.details.attemptsLeft as number).sort((x, y) => y - x);
    expect(lefts).toEqual([2, 1, 0, ...Array(failed.length - 3).fill(0)]);

    const profile = await ctx.prisma.profile.findUniqueOrThrow({ where: { id } });
    const lockMs = ctx.app.get<AppConfig>(APP_CONFIG).loginLockMinutes * 60_000;
    expect(profile.lockedUntil!.getTime()).toBeGreaterThan(Date.now());
    expect(profile.lockedUntil!.getTime()).toBeLessThanOrEqual(Date.now() + lockMs);

    const next = await login(email, PASSWORD);
    expect(next.status).toBe(429);
    expect(next.body.code).toBe('ACCOUNT_LOCKED');
    expect(await ctx.prisma.eventLog.count({ where: { actorId: id, action: 'LOGIN_LOCKED' } })).toBe(1);
  });

  it('permite entrar cuando vence el bloqueo y reinicia el contador', async () => {
    const { email, id } = await ctx.registerAndVerify();
    for (let i = 0; i < 3; i++) await login(email, 'incorrecta');
    await ctx.prisma.profile.update({ where: { id }, data: { lockedUntil: new Date(Date.now() - 1000) } });

    const ok = await login(email, PASSWORD);
    expect(ok.status).toBe(200);
    const profile = await ctx.prisma.profile.findUniqueOrThrow({ where: { id } });
    expect(profile).toMatchObject({ failedLoginAttempts: 0, lockedUntil: null });
  });

  it('un login exitoso reinicia el contador de fallos', async () => {
    const { email } = await ctx.registerAndVerify();
    await login(email, 'incorrecta');
    await login(email, 'incorrecta');
    expect((await login(email, PASSWORD)).status).toBe(200);
    expect((await login(email, 'incorrecta')).body.details).toEqual({ attemptsLeft: 2 });
  });

  it('no revela attemptsLeft cuando la cuenta no existe', async () => {
    const response = await login(uniqueEmail('fantasma'), 'cualquiera123');
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_CREDENTIALS', message: expect.any(String), details: {} });
  });

  it('con la clave correcta pero el correo sin verificar responde EMAIL_NOT_VERIFIED', async () => {
    const { email } = await ctx.register();
    const response = await login(email, PASSWORD);
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('EMAIL_NOT_VERIFIED');
  });
});
