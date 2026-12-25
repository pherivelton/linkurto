import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, Raw } from 'typeorm';
import { ClickFailure } from './click-failure.entity.js';
import { Click } from './click.entity.js';
import { LinkDevice } from './link-device.entity.js';

const ONE_DAY = 24 * 60 * 60 * 1000;

/**
 * Apaga os cliques e as falhas com mais de 30 dias, o maior período das
 * estatísticas, e os aparelhos sem acesso nesse tempo. O total de cada link
 * fica em links.clicks e não muda.
 */
@Injectable()
export class ClickCleanupService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(ClickCleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(@InjectDataSource() private readonly db: DataSource) {}

  // Sem esperar: com muitos cliques, os links ficariam fora do ar até acabar.
  onApplicationBootstrap(): void {
    void this.deleteAllOld();
    this.timer = setInterval(() => void this.deleteAllOld(), ONE_DAY);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async deleteAllOld(): Promise<void> {
    await this.deleteOld(Click, 'createdAt');
    await this.deleteOld(ClickFailure, 'createdAt');
    await this.deleteOld(LinkDevice, 'lastSeenAt');
  }

  /** Uma falha não derruba a API: a próxima limpeza apaga o que ficou. */
  private async deleteOld(entity: Function, dateColumn: string): Promise<void> {
    try {
      await this.db.manager.delete(entity, {
        [dateColumn]: Raw((column) => `${column} < now() - interval '30 days'`),
      });
    } catch (error) {
      this.logger.error(`Não foi possível limpar ${entity.name}`, error);
    }
  }
}
