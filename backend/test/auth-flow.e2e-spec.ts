import { createTestApp, PASSWORD, TestContext, uniqueEmail } from './helpers.js';

describe('Flujo de cuenta', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('registro, verificación, login, refresh con rotación, perfil y logout', async () => {
    const email = uniqueEmail('flujo');
    const registered = await ctx.http().post('/api/v1/auth/register').send({
      accountType: 'PERSON',
      name: '  Camila ',
      lastName: 'Torres',
      email: `  ${email.toUpperCase()} `,
      password: PASSWORD,
      policyVersion: '1.0',
      acceptsPolicy: true,
      isAdult: true,
    });
    expect(registered.status).toBe(201);
    expect(registered.body).toEqual({ id: expect.any(Number), email, status: 'PENDING_VERIFICATION' });

    const verified = await ctx.http().post('/api/v1/auth/verify-email').send({ email, code: ctx.codeFor(email) });
    expect(verified.status).toBe(200);
    expect(verified.body.profile).toEqual({
      id: registered.body.id,
      role: 'PERSON',
      name: 'Camila',
      lastName: 'Torres',
      email,
      emailVerified: true,
      avatarUrl: null,
      plan: null,
    });

    const consent = await ctx.prisma.consent.findFirstOrThrow({ where: { profileId: registered.body.id } });
    expect(consent).toMatchObject({ policyVersion: '1.0', adultConfirmed: true });

    const login = await ctx.http().post('/api/v1/auth/login').send({ email, password: PASSWORD });
    expect(login.status).toBe(200);
    expect(Object.keys(login.body).sort()).toEqual(['accessToken', 'profile', 'refreshToken']);

    const refreshed = await ctx.http().post('/api/v1/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.refreshToken).not.toBe(login.body.refreshToken);

    const reused = await ctx.http().post('/api/v1/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(reused.status).toBe(401);
    expect(reused.body.code).toBe('UNAUTHORIZED');

    const me = await ctx.http().get('/api/v1/me').set('Authorization', `Bearer ${refreshed.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(email);

    const logout = await ctx
      .http()
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
      .send({ refreshToken: refreshed.body.refreshToken });
    expect(logout.status).toBe(204);

    const afterLogout = await ctx.http().post('/api/v1/auth/refresh').send({ refreshToken: refreshed.body.refreshToken });
    expect(afterLogout.status).toBe(401);
  });

  it('las rutas con sesión rechazan peticiones sin token o con token alterado', async () => {
    const none = await ctx.http().get('/api/v1/me');
    expect(none.status).toBe(401);
    expect(none.body).toEqual({ code: 'UNAUTHORIZED', message: expect.any(String), details: {} });

    const forged = await ctx.http().get('/api/v1/me').set('Authorization', 'Bearer abc.def.ghi');
    expect(forged.status).toBe(401);
  });

  it('una empresa nace con el plan gratuito', async () => {
    const business = await ctx.registerAndVerify({ accountType: 'BUSINESS', name: 'Bicicletas del Norte', lastName: undefined });
    const me = await ctx.http().get('/api/v1/me').set('Authorization', `Bearer ${business.accessToken}`);
    expect(me.body).toMatchObject({
      role: 'BUSINESS',
      name: 'Bicicletas del Norte',
      lastName: null,
      plan: { code: 'FREE', name: 'Gratuito', maxActiveListings: 1, expiresAt: null },
    });
  });

  it('rechaza un correo repetido sin importar mayúsculas ni espacios', async () => {
    const account = await ctx.register();
    const again = await ctx.http().post('/api/v1/auth/register').send({
      accountType: 'PERSON',
      name: 'Otra',
      lastName: 'Persona',
      email: ` ${account.email.toUpperCase()}`,
      password: PASSWORD,
      policyVersion: '1.0',
      acceptsPolicy: true,
      isAdult: true,
    });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('EMAIL_TAKEN');
  });

  it('valida el cuerpo del registro', async () => {
    const base = { accountType: 'PERSON', name: 'Ana', lastName: 'Gómez', password: PASSWORD, policyVersion: '1.0', acceptsPolicy: true, isAdult: true };
    const cases: Record<string, Record<string, unknown>> = {
      acceptsPolicy: { acceptsPolicy: false },
      isAdult: { isAdult: false },
      policyVersion: { policyVersion: '0.1' },
      password: { password: 'corta' },
      lastName: { lastName: undefined },
      email: { email: 'no-es-correo' },
      accountType: { accountType: 'MODERATOR' },
      extra: { rol: 'MODERATOR' },
    };
    for (const [field, change] of Object.entries(cases)) {
      const response = await ctx.http().post('/api/v1/auth/register').send({ ...base, email: uniqueEmail(), ...change });
      expect({ field, status: response.status, code: response.body.code }).toEqual({ field, status: 400, code: 'VALIDATION' });
      expect(response.body.details.fields).toBeDefined();
    }
    const tooLong = await ctx.http().post('/api/v1/auth/register').send({ ...base, email: uniqueEmail(), password: 'x'.repeat(129) });
    expect(tooLong.body.code).toBe('VALIDATION');
  });

  it('responde con el formato de error para rutas inexistentes y JSON mal formado', async () => {
    const missing = await ctx.http().get('/api/v1/no-existe');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ code: 'NOT_FOUND', message: expect.any(String), details: {} });

    const malformed = await ctx.http().post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.code).toBe('VALIDATION');
  });

  it('deja registro de auditoría sin datos personales', async () => {
    const account = await ctx.registerAndVerify();
    const events = await ctx.prisma.eventLog.findMany({ where: { actorId: account.id }, orderBy: { id: 'asc' } });
    expect(events.map((e) => e.action)).toEqual(['REGISTER', 'EMAIL_VERIFIED']);
    expect(JSON.stringify(events.map((e) => ({ action: e.action, metadata: e.metadata })))).not.toContain(account.email);
  });
});
