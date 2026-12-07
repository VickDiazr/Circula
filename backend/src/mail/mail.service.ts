import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { MailMessage, MailPort } from './mail.port.js';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly port: MailPort,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async deliver(message: MailMessage): Promise<boolean> {
    try {
      await this.port.send(message);
      return true;
    } catch (error) {
      this.logger.error(`No se pudo enviar el correo "${message.subject}": ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  sendVerificationCode(to: string, code: string): Promise<boolean> {
    return this.deliver({
      to,
      subject: 'Tu código de verificación de Circula',
      text:
        `Tu código de verificación es ${code}.\n\n` +
        `Vence en ${this.config.codeTtlMinutes} minutos. Si no creaste una cuenta en Circula, ignora este mensaje.`,
    });
  }
}
