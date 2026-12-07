import { Global, Module } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { ConsoleMailDriver } from './console-mail.driver.js';
import { MailPort } from './mail.port.js';
import { MailService } from './mail.service.js';
import { ResendMailDriver } from './resend-mail.driver.js';

@Global()
@Module({
  providers: [
    {
      provide: MailPort,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): MailPort =>
        config.mailDriver === 'resend' ? new ResendMailDriver(config.resendApiKey, config.mailFrom) : new ConsoleMailDriver(),
    },
    MailService,
  ],
  exports: [MailPort, MailService],
})
export class MailModule {}
