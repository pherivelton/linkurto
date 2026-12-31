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
// De um bloco IPv6 /48 inteiro. Quem tem um dispõe de 65.536 endereços, e cada um
// teria o próprio limite.
const MAILS_PER_BLOCK = 30;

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
    const block = normalizeIp(client, 48);
    const hasBlock = block !== address; // Só em IPv6.
    // Com o limite 0, só lê. Antes do endereço, para um bloco cheio não ocupar
    // memória com cada um dele; somar aqui deixaria um só gastar o bloco inteiro.
    if (hasBlock) {
      const { totalHits } = await this.increment(`mail:${block}`, hours(1), 0);
      if (totalHits > MAILS_PER_BLOCK) throw tooManyRequests();
    }
    await this.count(`mail:${address}`, MAILS_PER_ADDRESS);
    if (hasBlock) await this.count(`mail:${block}`, MAILS_PER_BLOCK);
    // Separado por tipo: repetir o cadastro com o e-mail de alguém não pode
    // impedir essa pessoa de recuperar a senha.
    // Pelo endereço exato: se ana+1@ contasse junto com ana@, daria para esgotar
    // os pedidos dela sem que ela recebesse nenhum link.
    await this.count(`mail:${kind}:${email.toLowerCase()}`, MAILS_PER_EMAIL);
    // Por último, para um pedido recusado não gastar o limite de todos. O da
    // recuperação é contado no envio: veja sendRecovery().
    if (kind === 'sign-up' && (await this.isDailyLimitOver(kind))) {
      throw new ThrottlerException(
        'Recebemos cadastros demais hoje. Tente de novo amanhã',
      );
    }
  }

  /**
   * Envia um link de recuperação, se ainda houver algum no dia. Conta aqui, e não no
   * pedido: e-mails inventados gastariam a reserva sem que nada fosse enviado. Quem
   * pediu não fica sabendo, porque isso revelaria quem tem conta.
   */
  async sendRecovery(message: MailSendOptions): Promise<void> {
    if (!(await this.isDailyLimitOver('recovery'))) await this.send(message);
  }

  /** Nunca falha: quem fez o pedido já recebeu a resposta. */
  async send(message: MailSendOptions): Promise<void> {
    try {
      await this.mailer.send(message);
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
      this.logger.error(
        `Não foi possível enviar um e-mail: ${reason.filter(Boolean).join(' ')}`,
      );
    }
  }

  private async count(key: string, limit: number): Promise<void> {
    const { isBlocked } = await this.increment(key, hours(1), limit);
    if (isBlocked) throw tooManyRequests();
  }

  /**
   * O limite de todos juntos, em 24 horas, para não passar da cota do serviço de
   * e-mail. Um terço é só da recuperação, que muitos cadastros não podem impedir.
   */
  private async isDailyLimitOver(kind: Kind): Promise<boolean> {
    const total = this.config.get('MAIL_DAILY_LIMIT', { infer: true });
    const reserve = Math.floor(total / 3);
    const limit = kind === 'recovery' ? reserve : total - reserve;
    const { isBlocked, totalHits } = await this.increment(
      `mail:daily:${kind}`,
      days(1),
      limit,
    );
    // Só no último que coube: avisar a cada recusa encheria o log em um ataque.
    if (!isBlocked && totalHits === limit) {
      const name = kind === 'recovery' ? 'recuperação' : 'cadastro';
      this.logger.warn(
        `Limite diário de e-mails de ${name} atingido (${limit}): os próximos não serão enviados`,
      );
    }
    return isBlocked;
  }

  private increment(key: string, ttl: number, limit: number) {
    return this.requests.increment(key, ttl, limit, 0, 'mail');
  }
}

const tooManyRequests = () =>
  new ThrottlerException('Muitos pedidos. Espere 1 hora e tente de novo');
