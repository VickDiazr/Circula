export type MailDriver = 'console' | 'resend';
export type StorageDriver = 'local' | 'r2' | 'memory';
export type PaymentDriver = 'simulated';

export interface AppConfig {
  port: number;
  publicBaseUrl: string;
  databaseUrl: string;
  dbPoolMax: number;
  jwtSecret: string;
  webhookSecret: string;
  pendingTtlHours: number;
  paymentTtlHours: number;
  autoCompleteAfterEndHours: number;
  loginMaxAttempts: number;
  loginLockMinutes: number;
  accessTokenTtlMinutes: number;
  refreshTokenTtlDays: number;
  codeTtlMinutes: number;
  codeMaxAttempts: number;
  codeResendIntervalSeconds: number;
  codeResendMaxPerHour: number;
  paymentGatewayTimeoutMs: number;
  signedUrlTtlMinutes: number;
  subscriptionPeriodDays: number;
  commissionRate: number;
  serviceFeeRate: number;
  policyRate: number;
  shippingFlatFee: number;
  policyVersion: string;
  mailDriver: MailDriver;
  resendApiKey: string;
  mailFrom: string;
  storageDriver: StorageDriver;
  r2AccountId: string;
  r2AccessKeyId: string;
  r2SecretAccessKey: string;
  r2Bucket: string;
  paymentDriver: PaymentDriver;
  schedulerEnabled: boolean;
}

type Env = Record<string, string | undefined>;

export function loadConfig(env: Env = process.env): AppConfig {
  const problems: string[] = [];

  const required = (name: string): string => {
    const value = env[name]?.trim();
    if (!value) {
      problems.push(`${name} es obligatoria y no está definida`);
      return '';
    }
    return value;
  };

  const text = (name: string, fallback: string): string => env[name]?.trim() || fallback;

  const number = (name: string, fallback: number, opts: { integer?: boolean; min?: number; max?: number } = {}): number => {
    const raw = env[name]?.trim();
    if (raw === undefined || raw === '') return fallback;
    const value = Number(raw);
    const min = opts.min ?? 0;
    if (!Number.isFinite(value) || value < min || (opts.integer && !Number.isInteger(value)) || (opts.max !== undefined && value > opts.max)) {
      problems.push(`${name} tiene un valor no válido: "${raw}"`);
      return fallback;
    }
    return value;
  };

  const choice = <T extends string>(name: string, allowed: readonly T[], fallback: T): T => {
    const raw = env[name]?.trim();
    if (!raw) return fallback;
    if (!(allowed as readonly string[]).includes(raw)) {
      problems.push(`${name} debe ser uno de: ${allowed.join(', ')}`);
      return fallback;
    }
    return raw as T;
  };

  const flag = (name: string, fallback: boolean): boolean => {
    const raw = env[name]?.trim().toLowerCase();
    if (!raw) return fallback;
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    problems.push(`${name} debe ser true o false`);
    return fallback;
  };

  const port = number('PORT', 8080, { integer: true, min: 1, max: 65535 });
  const mailDriver = choice<MailDriver>('MAIL_DRIVER', ['console', 'resend'], 'console');
  const storageDriver = choice<StorageDriver>('STORAGE_DRIVER', ['local', 'r2', 'memory'], 'local');
  const paymentDriver = choice<PaymentDriver>('PAYMENT_DRIVER', ['simulated'], 'simulated');

  const config: AppConfig = {
    port,
    publicBaseUrl: text('PUBLIC_BASE_URL', env['RENDER_EXTERNAL_URL'] || `http://localhost:${port}`).replace(/\/+$/, ''),
    databaseUrl: required('DATABASE_URL'),
    dbPoolMax: number('DB_POOL_MAX', 10, { integer: true, min: 1 }),
    jwtSecret: required('JWT_SECRET'),
    webhookSecret: required('WEBHOOK_SECRET'),
    pendingTtlHours: number('PENDING_TTL_HOURS', 24),
    paymentTtlHours: number('PAYMENT_TTL_HOURS', 24),
    autoCompleteAfterEndHours: number('AUTO_COMPLETE_AFTER_END_HOURS', 48),
    loginMaxAttempts: number('LOGIN_MAX_ATTEMPTS', 3, { integer: true, min: 1 }),
    loginLockMinutes: number('LOGIN_LOCK_MINUTES', 15),
    accessTokenTtlMinutes: number('ACCESS_TOKEN_TTL_MINUTES', 15, { min: 1 }),
    refreshTokenTtlDays: number('REFRESH_TOKEN_TTL_DAYS', 30, { min: 1 }),
    codeTtlMinutes: number('CODE_TTL_MINUTES', 15, { min: 1 }),
    codeMaxAttempts: number('CODE_MAX_ATTEMPTS', 5, { integer: true, min: 1 }),
    codeResendIntervalSeconds: number('CODE_RESEND_INTERVAL_SECONDS', 60),
    codeResendMaxPerHour: number('CODE_RESEND_MAX_PER_HOUR', 5, { integer: true, min: 1 }),
    paymentGatewayTimeoutMs: number('PAYMENT_GATEWAY_TIMEOUT_MS', 15000, { integer: true, min: 1 }),
    signedUrlTtlMinutes: number('SIGNED_URL_TTL_MINUTES', 15, { min: 1 }),
    subscriptionPeriodDays: number('SUBSCRIPTION_PERIOD_DAYS', 30, { min: 1 }),
    commissionRate: number('COMMISSION_RATE', 0.08, { max: 1 }),
    serviceFeeRate: number('SERVICE_FEE_RATE', 0.06, { max: 1 }),
    policyRate: number('POLICY_RATE', 0.1, { max: 1 }),
    shippingFlatFee: number('SHIPPING_FLAT_FEE', 0, { integer: true }),
    policyVersion: text('POLICY_VERSION', '1.0'),
    mailDriver,
    resendApiKey: '',
    mailFrom: text('MAIL_FROM', 'Circula <no-reply@circula.local>'),
    storageDriver,
    r2AccountId: '',
    r2AccessKeyId: '',
    r2SecretAccessKey: '',
    r2Bucket: '',
    paymentDriver,
    schedulerEnabled: flag('SCHEDULER_ENABLED', true),
  };

  if (mailDriver === 'resend') config.resendApiKey = required('RESEND_API_KEY');
  if (storageDriver === 'r2') {
    config.r2AccountId = required('R2_ACCOUNT_ID');
    config.r2AccessKeyId = required('R2_ACCESS_KEY_ID');
    config.r2SecretAccessKey = required('R2_SECRET_ACCESS_KEY');
    config.r2Bucket = required('R2_BUCKET');
  }

  if (problems.length > 0) {
    throw new Error(`Configuración inválida:\n- ${problems.join('\n- ')}`);
  }
  return config;
}
