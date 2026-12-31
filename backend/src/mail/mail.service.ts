import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailError, Mailer, type MailSendOptions } from '@nestjs/mail';
import {
  days,
  hours,
  normalizeIp,
  ThrottlerException,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { clientAddress } from '../common/client-address.js';
import type { Env } from '../config/env.js';

// Limites por hora. Sem eles, daria para encher a caixa de entrada de alguém e
// gastar a cota do serviço de e-mail.
const MAILS_PER_ADDRESS = 10;
const MAILS_PER_EMAIL = 3;
// Em 24 horas, de cada tipo. Só por hora, um endereço sozinho encheria o limite de
// todos.
const MAILS_PER_ADDRESS_AND_DAY = 10;
// De um bloco IPv6 /48 inteiro. Quem tem um dispõe de 65.536 endereços, e cada um
// teria o próprio limite.
const MAILS_PER_BLOCK_AND_DAY = 30;
// De todos juntos, em 24 horas. Com smtp, MAIL_DAILY_LIMIT é obrigatória.
const DEFAULT_DAILY_LIMIT = 300;

type Kind = 'recovery' | 'sign-up';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly mailer: Mailer,
    @Inject(ThrottlerStorage) private readonly requests: ThrottlerStorage,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * Conta um pedido que pode enviar um e-mail, ou responde 429. Chame antes de
   * procurar a conta: contar só quando ela existe revelaria quem tem conta.
   */
  async countRequest(
    kind: Kind,
    email: string,
    ip: string | undefined,
  ): Promise<void> {
    // O que não é um IP conta junto, para não escapar do limite.
    const client = clientAddress(ip) ?? 'desconhecido';
    const address = normalizeIp(client);
    // Um IPv4 não tem bloco: os dois são iguais, e vale o limite do endereço.
    const daily = new Map([
      [normalizeIp(client, 48), MAILS_PER_BLOCK_AND_DAY],
      [address, MAILS_PER_ADDRESS_AND_DAY],
    ]);
    // Primeiro só lê, com o limite 0, e o bloco antes: um pedido recusado aqui não
    // gasta nada, e um bloco cheio não ocupa memória com cada endereço dele.
    for (const [source, limit] of daily) {
      const key = `mail:daily:${kind}:${source}`;
      const { totalHits } = await this.increment(key, days(1), 0);
      if (totalHits > limit) throw tooManyToday();
    }
    await this.count(`mail:${address}`, MAILS_PER_ADDRESS);
    for (const [source, limit] of daily)
      await this.increment(`mail:daily:${kind}:${source}`, days(1), limit);
    // Separado por tipo: repetir o cadastro com o e-mail de alguém não pode
    // impedir essa pessoa de recuperar a senha.
    // Pelo endereço exato: se ana+1@ contasse junto com ana@, daria para esgotar
    // os pedidos dela sem que ela recebesse nenhum link.
    await this.count(`mail:${kind}:${email.toLowerCase()}`, MAILS_PER_EMAIL);
    // Por último, para um pedido recusado não gastar o limite de todos.
    if (await this.isDailyLimitOver(kind)) throw tooManyToday();
  }

  /** Nunca falha: quem fez o pedido já recebeu a resposta. */
  async send(message: MailSendOptions): Promise<void> {
    try {
      await this.mailer.send(message);
      // O assunto é um dos textos fixos do código e diz que e-mail era.
      this.logger.log('E-mail enviado', { subject: message.subject });
    } catch (error) {
      // Sem a mensagem do erro, que pode ter o e-mail da pessoa. O código de
      // uma falha de conexão, como ECONNREFUSED, vem na causa.
      const { name, code, phase, permanent, cause } = error as MailError & {
        phase?: string;
        cause?: { code?: string };
      };
      const reason = [
        name,
        code ?? cause?.code ?? phase,
        permanent && 'permanente',
      ];
      this.logger.error('Não foi possível enviar um e-mail', {
        subject: message.subject,
        reason: reason.filter(Boolean).join(' '),
      });
    }
  }

  private async count(key: string, limit: number): Promise<void> {
    const { isBlocked } = await this.increment(key, hours(1), limit);
    if (isBlocked) throw tooManyRequests();
  }

  /**
   * O limite de todos juntos, em 24 horas, para não passar da cota do serviço de
   * e-mail. Um terço é só da recuperação, que muitos cadastros não podem impedir.
   * Conta o pedido, e não o envio: se só quem tem conta gastasse o limite, o que
   * sobra dele revelaria quem tem.
   */
  private async isDailyLimitOver(kind: Kind): Promise<boolean> {
    const total =
      this.config.get('MAIL_DAILY_LIMIT', { infer: true }) ??
      DEFAULT_DAILY_LIMIT;
    const reserve = Math.floor(total / 3);
    const limit = kind === 'recovery' ? reserve : total - reserve;
    const { isBlocked, totalHits } = await this.increment(
      `mail:daily:${kind}`,
      days(1),
      limit,
    );
    // Só no último que coube: avisar a cada recusa encheria o log em um ataque.
    if (!isBlocked && totalHits === limit)
      this.logger.warn(
        'Limite diário de e-mails atingido: os próximos não serão enviados',
        { kind, limit },
      );
    return isBlocked;
  }

  private increment(key: string, ttl: number, limit: number) {
    return this.requests.increment(key, ttl, limit, 0, 'mail');
  }
}

const tooManyRequests = () =>
  new ThrottlerException('Muitos pedidos. Espere 1 hora e tente de novo');

const tooManyToday = () =>
  new ThrottlerException('Recebemos muitos pedidos hoje. Tente de novo amanhã');
