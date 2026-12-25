import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import { Click } from './click.entity.js';

const ONE_DAY = 24 * 60 * 60 * 1000;

/**
 * Apaga os cliques com mais de 30 dias, o maior período das estatísticas. O
 * total de cada link fica em links.clicks e não muda.
 */
@Injectable()
export class ClickCleanupService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(ClickCleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Click) private readonly clicks: Repository<Click>,
  ) {}

  // Sem esperar: com muitos cliques, os links ficariam fora do ar até acabar.
  onApplicationBootstrap(): void {
    void this.deleteOld();
    this.timer = setInterval(() => void this.deleteOld(), ONE_DAY);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** Uma falha não derruba a API: a próxima limpeza apaga o que ficou. */
  private async deleteOld(): Promise<void> {
    try {
      await this.clicks.delete({
        createdAt: Raw((column) => `${column} < now() - interval '30 days'`),
      });
    } catch (error) {
      this.logger.error('Não foi possível apagar os cliques antigos', error);
    }
  }
}
