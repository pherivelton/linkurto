import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  IsNull,
  Raw,
  type EntityTarget,
  type FindOptionsWhere,
  type ObjectLiteral,
} from 'typeorm';
import { EmailToken } from '../auth/email-token.entity.js';
import { User } from '../auth/user.entity.js';
import { ClickFailure } from './click-failure.entity.js';
import { Click } from './click.entity.js';
import { LinkDevice } from './link-device.entity.js';

// A página /privacidade promete apagar em até 31 dias: sobram umas 12 horas para
// uma limpeza que falhar.
const CLEANUP_INTERVAL = 12 * 60 * 60 * 1000;
const RETRY_DELAY = 10 * 60 * 1000;

/**
 * Apaga os cliques e as falhas com mais de 30 dias, o maior período das
 * estatísticas, e os aparelhos sem acesso nesse tempo. O total de cada link
 * fica em links.clicks e não muda. Apaga também os links de e-mail vencidos e as
 * contas de 7 dias que ninguém confirmou.
 */
@Injectable()
export class ClickCleanupService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(ClickCleanupService.name);
  private timer?: NodeJS.Timeout;
  private retry?: NodeJS.Timeout;

  constructor(@InjectDataSource() private readonly db: DataSource) {}

  // Sem esperar: com muitos cliques, os links ficariam fora do ar até acabar.
  onApplicationBootstrap(): void {
    void this.deleteAllOld();
    this.timer = setInterval(() => void this.deleteAllOld(), CLEANUP_INTERVAL);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
    clearTimeout(this.retry);
  }

  private async deleteAllOld(): Promise<void> {
    const clicks = await this.deleteOld(Click, {
      createdAt: olderThan('30 days'),
    });
    const failures = await this.deleteOld(ClickFailure, {
      createdAt: olderThan('30 days'),
    });
    const devices = await this.deleteOld(LinkDevice, {
      lastSeenAt: olderThan('30 days'),
    });
    const emailLinks = await this.deleteOld(EmailToken, {
      expiresAt: olderThan('0 days'),
    });
    const accounts = await this.deleteOld(User, {
      emailVerifiedAt: IsNull(),
      disabledAt: IsNull(), // Uma bloqueada fica, para o e-mail não ficar livre.
      createdAt: olderThan('7 days'),
      // Quem repetiu o cadastro agora ainda pode ter um link que vale.
      id: Raw(
        (id) =>
          `${id} NOT IN (SELECT "userId" FROM email_tokens WHERE "expiresAt" > now())`,
      ),
    });
    this.logger.log('Limpeza concluída', {
      clicks,
      failures,
      devices,
      emailLinks,
      accounts,
    });
    // A limpeza de 12 em 12 horas pode acabar com uma repetição já marcada.
    clearTimeout(this.retry);
    if ([clicks, failures, devices, emailLinks, accounts].includes(null)) {
      // unref: uma limpeza que falha com a API parando não pode segurar o processo.
      this.retry = setTimeout(
        () => void this.deleteAllOld(),
        RETRY_DELAY,
      ).unref();
    }
  }

  /**
   * Quantas linhas apagou, ou null se falhar. Uma falha não derruba a API: a limpeza
   * se repete em 10 minutos, até apagar o que ficou.
   */
  private async deleteOld<T extends ObjectLiteral>(
    entity: EntityTarget<T> & Function,
    where: FindOptionsWhere<T>,
  ): Promise<number | null> {
    try {
      const { affected } = await this.db.manager.delete(entity, where);
      return affected ?? null;
    } catch (error) {
      this.logger.error('Não foi possível limpar', error, {
        table: entity.name,
      });
      return null;
    }
  }
}

const olderThan = (interval: string) =>
  Raw((column) => `${column} < now() - interval '${interval}'`);
