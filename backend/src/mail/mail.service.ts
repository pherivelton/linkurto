import { Inject, Injectable, Logger } from '@nestjs/common';
import { MailError, Mailer, type MailSendOptions } from '@nestjs/mail';
import {
  hours,
  normalizeIp,
  ThrottlerException,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { clientAddress } from '../common/client-address.js';

// Limites por hora. Sem eles, daria para encher a caixa de entrada de alguém e
// gastar a cota do serviço de e-mail.
const MAILS_PER_ADDRESS = 10;
const MAILS_PER_EMAIL = 3;

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly mailer: Mailer,
    @Inject(ThrottlerStorage) private readonly requests: ThrottlerStorage,
  ) {}

  /**
   * Conta um pedido que pode enviar um e-mail, ou responde 429. Chame antes de
   * procurar a conta: contar só quando ela existe revelaria quem tem conta.
   */
  async countRequest(
    kind: 'recovery' | 'sign-up',
    email: string,
    ip: string | undefined,
  ): Promise<void> {
    // O que não é um IP conta junto, para não escapar do limite.
    const address = normalizeIp(clientAddress(ip) ?? 'desconhecido');
    await this.count(`mail:${address}`, MAILS_PER_ADDRESS);
    // Separado por tipo: repetir o cadastro com o e-mail de alguém não pode
    // impedir essa pessoa de recuperar a senha.
    await this.count(`mail:${kind}:${email.toLowerCase()}`, MAILS_PER_EMAIL);
  }

  /** Nunca falha: quem fez o pedido já recebeu a resposta. */
  async send(message: MailSendOptions): Promise<void> {
    try {
      await this.mailer.send(message);
    } catch (error) {
      // Só o tipo e o código: a mensagem do erro pode ter o e-mail da pessoa.
      const { name, code = '' } = error as MailError;
      this.logger.error(
        `Não foi possível enviar um e-mail: ${name} ${code}`.trimEnd(),
      );
    }
  }

  private async count(key: string, limit: number): Promise<void> {
    const { isBlocked } = await this.requests.increment(
      key,
      hours(1),
      limit,
      0,
      'mail',
    );
    if (isBlocked) {
      throw new ThrottlerException(
        'Muitos pedidos. Espere 1 hora e tente de novo',
      );
    }
  }
}
