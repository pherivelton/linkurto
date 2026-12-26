import { ConfigService } from '@nestjs/config';
import { FileMailTransport, SmtpTransport } from '@nestjs/mail';
import { mailOptions } from './mail.module.js';

describe('mailOptions', () => {
  it('com file, grava em um arquivo e nada é enviado', () => {
    const { transport } = mailOptions(
      new ConfigService({ MAIL_TRANSPORT: 'file' }),
    );
    expect(transport).toBeInstanceOf(FileMailTransport);
  });

  it('com smtp, envia pelo servidor e com o remetente configurados', () => {
    const { transport, from } = mailOptions(
      new ConfigService({
        MAIL_TRANSPORT: 'smtp',
        SMTP_URL: 'smtp://usuario:senha@smtp.exemplo.com:587',
        MAIL_FROM: 'linkurto <nao-responda@exemplo.com>',
      }),
    );
    expect(transport).toBeInstanceOf(SmtpTransport);
    expect(from).toBe('linkurto <nao-responda@exemplo.com>');
  });
});
