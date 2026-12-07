import { Logger } from '@nestjs/common';
import { MailMessage, MailPort } from './mail.port.js';

export class ConsoleMailDriver extends MailPort {
  private readonly logger = new Logger('Correo');

  async send(message: MailMessage): Promise<void> {
    this.logger.log(`Para: ${message.to} | Asunto: ${message.subject}\n${message.text}`);
  }
}
