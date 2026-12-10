import { loadConfig } from './config.js';

const base = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 's', WEBHOOK_SECRET: 'w' };

describe('loadConfig', () => {
  it('toma la URL pública de RENDER_EXTERNAL_URL y, si no existe, de localhost', () => {
    expect(loadConfig({ ...base, PORT: '10000' }).publicBaseUrl).toBe('http://localhost:10000');
    expect(loadConfig({ ...base, RENDER_EXTERNAL_URL: 'https://circula-api.onrender.com/' }).publicBaseUrl).toBe('https://circula-api.onrender.com');
    expect(loadConfig({ ...base, RENDER_EXTERNAL_URL: 'https://a.onrender.com', PUBLIC_BASE_URL: 'https://api.circula.co' }).publicBaseUrl).toBe('https://api.circula.co');
  });

  it('aplica los valores por defecto', () => {
    const config = loadConfig(base);
    expect(config).toMatchObject({
      port: 8080,
      pendingTtlHours: 24,
      loginMaxAttempts: 3,
      loginLockMinutes: 15,
      accessTokenTtlMinutes: 15,
      refreshTokenTtlDays: 30,
      codeTtlMinutes: 15,
      codeMaxAttempts: 5,
      codeResendIntervalSeconds: 60,
      codeResendMaxPerHour: 5,
      paymentGatewayTimeoutMs: 15000,
      commissionRate: 0.08,
      serviceFeeRate: 0.06,
      policyRate: 0.1,
      shippingFlatFee: 0,
      policyVersion: '1.0',
      mailDriver: 'console',
      storageDriver: 'local',
      paymentDriver: 'simulated',
    });
  });

  it('falla con un mensaje claro si faltan las variables obligatorias', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL.*\n.*JWT_SECRET.*\n.*WEBHOOK_SECRET/);
  });

  it('rechaza números y drivers inválidos', () => {
    expect(() => loadConfig({ ...base, LOGIN_MAX_ATTEMPTS: 'tres' })).toThrow(/LOGIN_MAX_ATTEMPTS/);
    expect(() => loadConfig({ ...base, MAIL_DRIVER: 'smtp' })).toThrow(/MAIL_DRIVER/);
  });

  it('exige las credenciales del driver elegido', () => {
    expect(() => loadConfig({ ...base, MAIL_DRIVER: 'resend' })).toThrow(/RESEND_API_KEY/);
    expect(() => loadConfig({ ...base, STORAGE_DRIVER: 'r2' })).toThrow(/R2_BUCKET/);
  });
});
