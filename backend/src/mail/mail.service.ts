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
    if (message.to.endsWith('@circula.invalid')) return false;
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

  reservationReceived(to: string, title: string, startDate: string, endDate: string): Promise<boolean> {
    return this.deliver({
      to,
      subject: 'Recibiste una solicitud de alquiler',
      text: `Te llegó una solicitud para "${title}" del ${startDate} al ${endDate}. Respóndela desde la app antes de que venza.`,
    });
  }

  reservationReplied(to: string, title: string, accepted: boolean): Promise<boolean> {
    return this.deliver({
      to,
      subject: accepted ? 'Tu solicitud fue aceptada' : 'Tu solicitud fue rechazada',
      text: accepted
        ? `Aceptaron tu solicitud para "${title}". Entra a la app y págala antes de que venza.`
        : `Rechazaron tu solicitud para "${title}". Puedes buscar otras publicaciones en la app.`,
    });
  }

  reservationExpired(to: string, title: string): Promise<boolean> {
    return this.deliver({
      to,
      subject: 'Una solicitud de alquiler venció',
      text: `La solicitud para "${title}" venció sin completarse.`,
    });
  }

  paymentConfirmed(to: string, title: string): Promise<boolean> {
    return this.deliver({
      to,
      subject: 'Pago confirmado',
      text: `Se confirmó el pago de la reserva de "${title}". Ya puedes coordinar la entrega desde la app.`,
    });
  }

  reportReceived(to: string, title: string): Promise<boolean> {
    return this.deliver({
      to,
      subject: 'Recibiste un reporte',
      text: `Se creó un reporte sobre la reserva de "${title}". Puedes revisarlo en la app.`,
    });
  }
}
