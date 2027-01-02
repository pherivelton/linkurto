import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FileMailTransport,
  MailModule as NestMailModule,
  SmtpTransport,
  type MailModuleOptions,
} from '@nestjs/mail';
import type { Env } from '../config/env.js';
import { MailService } from './mail.service.js';

@Module({
  imports: [
    NestMailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: mailOptions,
    }),
  ],
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}

export function mailOptions(
  config: ConfigService<Env, true>,
): MailModuleOptions {
  if (config.get('MAIL_TRANSPORT', { infer: true }) === 'file') {
    return {
      transport: new FileMailTransport({
        directory:
          config.get('MAIL_DIR', { infer: true }) ||
          join(import.meta.dirname, '../../var/mail'),
        log: false, // Escreveria o e-mail da pessoa no log.
      }),
      from: 'linkurto <nao-responda@localhost>',
    };
  }
  return {
    transport: new SmtpTransport({
      url: config.get('SMTP_URL', { infer: true }),
    }),
    from: config.get('MAIL_FROM', { infer: true }),
  };
}
