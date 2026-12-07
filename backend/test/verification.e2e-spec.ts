import { createTestApp, TestContext, uniqueEmail } from './helpers.js';

describe('Verificación del correo', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const verify = (email: string, code: string) => ctx.http().post('/api/v1/auth/verify-email').send({ email, code });
  const wrongCode = (real: string) => (real === '000000' ? '111111' : '000000');

  it('un código incorrecto suma un intento y entrega attemptsLeft', async () => {
    const { email } = await ctx.register();
    const wrong = wrongCode(ctx.codeFor(email));
    const first = await verify(email, wrong);
    expect(first.status).toBe(400);
    expect(first.body).toEqual({ code: 'INVALID_CODE', message: expect.any(String), details: { attemptsLeft: 4 } });
    expect((await verify(email, wrong)).body.details).toEqual({ attemptsLeft: 3 });
  });

  it('al agotar los intentos ni el código correcto sirve y responde CODE_EXPIRED', async () => {
    const { email } = await ctx.register();
    const real = ctx.codeFor(email);
    for (let i = 0; i < 5; i++) await verify(email, wrongCode(real));
    const response = await verify(email, real);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('CODE_EXPIRED');
  });

  it('un código vencido responde CODE_EXPIRED', async () => {
    const { email, id } = await ctx.register();
    await ctx.prisma.emailVerificationCode.updateMany({ where: { profileId: id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await verify(email, ctx.codeFor(email))).body.code).toBe('CODE_EXPIRED');
  });

  it('un código ya usado y un correo desconocido responden CODE_EXPIRED', async () => {
    const { email } = await ctx.registerAndVerify();
    expect((await verify(email, ctx.codeFor(email))).body.code).toBe('CODE_EXPIRED');
    expect((await verify(uniqueEmail('nadie'), '123456')).body.code).toBe('CODE_EXPIRED');
  });

  it('el código correcto deja la cuenta ACTIVE y marca el código como usado', async () => {
    const { email, id } = await ctx.register();
    const response = await verify(email, ctx.codeFor(email));
    expect(response.status).toBe(200);
    const profile = await ctx.prisma.profile.findUniqueOrThrow({ where: { id } });
    expect(profile.status).toBe('ACTIVE');
    expect(profile.emailVerifiedAt).toBeInstanceOf(Date);
    const code = await ctx.prisma.emailVerificationCode.findFirstOrThrow({ where: { profileId: id } });
    expect(code.usedAt).toBeInstanceOf(Date);
    expect(code.codeHash).not.toContain(ctx.codeFor(email));
  });

  it('un código con formato inválido responde VALIDATION', async () => {
    const { email } = await ctx.register();
    expect((await verify(email, '12ab')).body.code).toBe('VALIDATION');
  });

  it('resend-code responde 204 siempre y aplica el intervalo mínimo con 429', async () => {
    const unknown = await ctx.http().post('/api/v1/auth/resend-code').send({ email: uniqueEmail('nadie') });
    expect(unknown.status).toBe(204);

    const { email } = await ctx.register();
    const tooSoon = await ctx.http().post('/api/v1/auth/resend-code').send({ email });
    expect(tooSoon.status).toBe(429);
    expect(tooSoon.body.code).toBe('TOO_MANY_REQUESTS');
    expect(tooSoon.body.details.retryAfter).toBeGreaterThan(0);
    expect(tooSoon.body.details.retryAfter).toBeLessThanOrEqual(60);
    expect(tooSoon.headers['retry-after']).toBe(String(tooSoon.body.details.retryAfter));

    const verified = await ctx.registerAndVerify();
    const active = await ctx.http().post('/api/v1/auth/resend-code').send({ email: verified.email });
    expect(active.status).toBe(204);
    expect(ctx.mails.filter((m) => m.to === verified.email)).toHaveLength(1);
  });
});

describe('Reenvío del código sin intervalo', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    process.env['CODE_RESEND_INTERVAL_SECONDS'] = '0';
    process.env['CODE_RESEND_MAX_PER_HOUR'] = '3';
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
    delete process.env['CODE_RESEND_INTERVAL_SECONDS'];
    delete process.env['CODE_RESEND_MAX_PER_HOUR'];
  });

  it('invalida los códigos anteriores y respeta el máximo por hora', async () => {
    const { email } = await ctx.register();
    const first = ctx.codeFor(email);

    const resend = () => ctx.http().post('/api/v1/auth/resend-code').send({ email });
    expect((await resend()).status).toBe(204);
    const second = ctx.codeFor(email);
    expect(second).not.toBe(first);
    expect((await resend()).status).toBe(204);

    const limit = await resend();
    expect(limit.status).toBe(429);
    expect(limit.body.code).toBe('TOO_MANY_REQUESTS');
    expect(limit.body.details.retryAfter).toBeGreaterThan(60);
    expect(limit.headers['retry-after']).toBe(String(limit.body.details.retryAfter));

    const newest = ctx.codeFor(email);
    const old = await ctx.http().post('/api/v1/auth/verify-email').send({ email, code: first === newest ? '000000' : first });
    expect(old.body.code).toBe('INVALID_CODE');
    expect((await ctx.http().post('/api/v1/auth/verify-email').send({ email, code: newest })).status).toBe(200);
  });
});
