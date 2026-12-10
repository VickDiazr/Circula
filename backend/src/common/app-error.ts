export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly details: Record<string, unknown> = {},
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }

  static retryable(code: string, message: string, retryAfter: number): AppError {
    const seconds = Math.max(1, Math.ceil(retryAfter));
    return new AppError(code, 429, message, { retryAfter: seconds }, { 'Retry-After': String(seconds) });
  }
}

export const Errors = {
  validation: (message = 'Hay datos inválidos o incompletos.', details: Record<string, unknown> = {}) =>
    new AppError('VALIDATION', 400, message, details),
  invalidCode: (attemptsLeft: number) => new AppError('INVALID_CODE', 400, 'El código no es correcto.', { attemptsLeft }),
  codeExpired: () => new AppError('CODE_EXPIRED', 400, 'El código venció o se agotaron los intentos. Pide uno nuevo.'),
  invalidPassword: () => new AppError('INVALID_PASSWORD', 400, 'La contraseña no es correcta.'),
  invalidCredentials: (attemptsLeft?: number) =>
    new AppError('INVALID_CREDENTIALS', 401, 'Correo o contraseña incorrectos.', attemptsLeft === undefined ? {} : { attemptsLeft }),
  unauthorized: () => new AppError('UNAUTHORIZED', 401, 'Debes iniciar sesión para continuar.'),
  emailNotVerified: () => new AppError('EMAIL_NOT_VERIFIED', 403, 'Debes confirmar tu correo para iniciar sesión.'),
  forbidden: (message = 'No tienes permiso para realizar esta acción.') => new AppError('FORBIDDEN', 403, message),
  notFound: (message = 'No se encontró el recurso.') => new AppError('NOT_FOUND', 404, message),
  emailTaken: () => new AppError('EMAIL_TAKEN', 409, 'Ya existe una cuenta con ese correo.'),
  activeRental: (message: string) => new AppError('ACTIVE_RENTAL', 409, message),
  datesTaken: () => new AppError('DATES_TAKEN', 409, 'Las fechas elegidas ya están reservadas.'),
  planLimit: (message: string) => new AppError('PLAN_LIMIT', 409, message),
  listingPaused: () => new AppError('LISTING_PAUSED', 409, 'La publicación está pausada y no recibe solicitudes.'),
  invalidStatus: (message = 'La acción no aplica al estado actual.') => new AppError('INVALID_STATUS', 409, message),
  paymentFailed: () => new AppError('PAYMENT_FAILED', 402, 'El pago fue rechazado.'),
  idempotencyConflict: () =>
    new AppError('IDEMPOTENCY_CONFLICT', 422, 'La clave de idempotencia ya se usó con una solicitud distinta.'),
  reportExists: () => new AppError('REPORT_EXISTS', 409, 'Ya hay un reporte abierto de ese tipo en la reserva.'),
  accountLocked: (retryAfter: number) =>
    AppError.retryable('ACCOUNT_LOCKED', 'La cuenta está bloqueada por demasiados intentos fallidos.', retryAfter),
  tooManyRequests: (retryAfter: number) => AppError.retryable('TOO_MANY_REQUESTS', 'Espera antes de pedir otro código.', retryAfter),
};
