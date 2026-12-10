import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Request } from 'express';
import { Errors } from '../common/app-error.js';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';

@Injectable()
export class WebhookSignatureGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { rawBody?: Buffer }>();
    const header = request.headers['x-signature'];
    const received = typeof header === 'string' ? header.trim().toLowerCase() : '';
    const expected = createHmac('sha256', this.config.webhookSecret)
      .update(request.rawBody ?? Buffer.alloc(0))
      .digest('hex');
    const valid = received.length === expected.length && timingSafeEqual(Buffer.from(received), Buffer.from(expected));
    if (!valid) throw Errors.unauthorized();
    return true;
  }
}
