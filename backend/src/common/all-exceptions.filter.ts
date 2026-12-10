import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { AppError, Errors } from './app-error.js';

const STATUS_CODES: Record<number, { code: string; message: string }> = {
  400: { code: 'VALIDATION', message: 'Hay datos inválidos o incompletos.' },
  401: { code: 'UNAUTHORIZED', message: 'Debes iniciar sesión para continuar.' },
  403: { code: 'FORBIDDEN', message: 'No tienes permiso para realizar esta acción.' },
  404: { code: 'NOT_FOUND', message: 'No se encontró el recurso.' },
  413: { code: 'VALIDATION', message: 'El archivo o el cuerpo de la solicitud es demasiado grande.' },
  415: { code: 'VALIDATION', message: 'El tipo de contenido no es compatible.' },
};

const MULTER_MESSAGES: Record<string, string> = {
  LIMIT_FILE_SIZE: 'Cada imagen puede pesar como máximo 1 MB.',
  LIMIT_FILE_COUNT: 'Enviaste más imágenes de las permitidas.',
  LIMIT_UNEXPECTED_FILE: 'Enviaste imágenes en un campo no permitido.',
};

function databaseConstraint(exception: unknown): AppError | null {
  const text = exception instanceof Error ? `${exception.message} ${JSON.stringify((exception as { meta?: unknown }).meta ?? {})}` : '';
  if (text.includes('reservation_no_overlap')) return Errors.datesTaken();
  if (text.includes('profile_email_key') || text.includes('profile_email_lower_check')) return Errors.emailTaken();
  return null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errores');

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const error = this.translate(exception);
    for (const [name, value] of Object.entries(error.headers)) response.setHeader(name, value);
    response.status(error.status).json({ code: error.code, message: error.message, details: error.details });
  }

  private translate(exception: unknown): AppError {
    if (exception instanceof AppError) return exception;

    const multerCode = (exception as { code?: unknown } | null)?.code;
    if (typeof multerCode === 'string' && multerCode in MULTER_MESSAGES) {
      return Errors.validation(MULTER_MESSAGES[multerCode], { reason: multerCode });
    }

    const constraint = databaseConstraint(exception);
    if (constraint) return constraint;

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const known = STATUS_CODES[status];
      if (known) {
        const body = exception.getResponse();
        const details =
          status === 400 && typeof body === 'object' && body !== null && 'details' in body
            ? ((body as { details: Record<string, unknown> }).details ?? {})
            : {};
        return new AppError(known.code, status === 413 || status === 415 ? 400 : status, known.message, details);
      }
    }

    const httpLike = (exception as { status?: unknown; statusCode?: unknown; expose?: unknown } | null) ?? {};
    const httpStatus = typeof httpLike.status === 'number' ? httpLike.status : httpLike.statusCode;
    if (typeof httpStatus === 'number' && httpStatus >= 400 && httpStatus < 500 && httpLike.expose === true) {
      return Errors.validation(STATUS_CODES[400].message);
    }

    this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    return new AppError('INTERNAL', HttpStatus.INTERNAL_SERVER_ERROR, 'Ocurrió un error inesperado. Intenta de nuevo más tarde.');
  }
}
