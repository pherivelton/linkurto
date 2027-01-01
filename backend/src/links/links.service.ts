import {
  ConflictException,
  GoneException,
  type HttpException,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  IsNull,
  LessThan,
  Raw,
  Repository,
  type EntityManager,
  type FindOptionsWhere,
} from 'typeorm';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../common/constraint-violation.js';
import { RepeatedLog } from '../common/repeated-log.js';
import type { Env } from '../config/env.js';
import { ClickFailure } from './click-failure.entity.js';
import { Click } from './click.entity.js';
import { DevicesService, type Visitor } from './devices.service.js';
import { CODE_PATTERN, generateCode } from './generate-code.js';
import { LinkDevice } from './link-device.entity.js';
import { LinkDisabledException } from './link-disabled.exception.js';
import { Link } from './link.entity.js';
import { linkNotFound } from './link-not-found.js';
import type { CreateLink, UpdateLink } from './links.schemas.js';
import { deleteLinks, isRetired, markKey } from './retired-codes.js';
import { WorkQueue } from './work-queue.js';

const MAX_ATTEMPTS = 5;
const MAX_LINKS = 1000;
const PAGE_SIZE = 100;
// Cliques com data e origem de cada link em 24 horas. O limite por endereço não
// basta: muitos endereços juntos encheriam o disco.
const MAX_SAVED_CLICKS = 10_000;
// O mesmo, somando os links da conta: com 1.000 links, só o teto de cada um deixaria
// gravar 10 milhões por dia. Um número maior também custa mais para contar.
const MAX_SAVED_CLICKS_PER_ACCOUNT = 50_000;
// Por quanto tempo uma conta cheia não é contada de novo, em ms. Sem isto, cada
// clique nela repetiria a consulta mais cara.
const FULL_ACCOUNT_MEMORY = 60_000;
// Cliques gravados ao mesmo tempo: metade das conexões (poolSize, em app.module.ts).
// Cada um prende uma enquanto espera o link, e sem isto ocupariam todas: ninguém
// conseguiria entrar na conta. De cada link, um só: os outros dele esperariam de
// qualquer jeito, e tirariam a vez dos outros links.
const MAX_SAVING = 5;
// Cliques esperando a vez. Limita a memória; os que passam disso abrem na hora.
const MAX_WAITING = 1000;
// Quanto um clique espera a vez, em ms. Com 2 segundos, um pico de 100 cliques em
// um link já perdia alguns.
const MAX_WAIT = 5000;
// Quanto pode demorar cada comando da gravação de um clique ou da falha dele, em ms. Sem
// isto, um comando lento prenderia a vaga sem fim. Os comandos somam. Passa dos 2
// segundos do `lock_timeout`, em app.module.ts, para a falha de um link preso continuar
// com o próprio código.
const MAX_WRITE = 3000;
// O mesmo para cada leitura de quem abre um link, que não exige login. Também somam, até
// 4. Fica bem abaixo do `connectTimeoutMS`, em app.module.ts: se a primeira já passa do
// prazo, a conexão fica livre antes de quem espera por uma, como o login, desistir.
const MAX_READ = 1000;

// Vai no próprio comando que abre, muda ou apaga o link: conferir antes deixaria
// um bloqueio passar no meio. "id" e o segundo "disabledAt" são da conta.
const NOT_DISABLED = Raw(
  (disabledAt) => `${disabledAt} IS NULL AND NOT EXISTS
    (SELECT 1 FROM users WHERE id = "userId" AND "disabledAt" IS NOT NULL)`,
);

export type LinkPage = {
  /** Uma página de 100, do mais novo para o mais antigo. */
  links: Link[];
  /** O `after` da próxima página. null: esta é a última. */
  nextCursor: string | null;
};

/** O código já foi de um link excluído. */
class RetiredCodeError extends Error {}

@Injectable()
export class LinksService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(LinksService.name);
  private readonly saving = new WorkQueue(MAX_SAVING, MAX_WAITING, MAX_WAIT);
  private readonly discarded = new RepeatedLog((message, count) =>
    this.logger.error(message, { count }),
  );

  // Até quando considerar cheia cada conta. Só entram as que chegaram ao teto.
  private readonly fullAccounts = new Map<number, number>();

  constructor(
    @InjectRepository(Link) private readonly links: Repository<Link>,
    private readonly devices: DevicesService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // Antes de atender: se falhar, a API não inicia.
  async onModuleInit(): Promise<void> {
    // No primeiro início é normal. Depois, a chave foi trocada, e os códigos
    // aposentados com a outra estão livres.
    if (await markKey(this.links.manager, this.retiredCodesKey))
      this.logger.warn('Chave dos códigos excluídos nova neste banco');
  }

  // Só depois de a API responder os pedidos em andamento, que ainda somam.
  onApplicationShutdown(): void {
    this.discarded.stop();
  }

  /**
   * Um código sorteado que já foi usado é trocado por outro; um escolhido, não.
   * `countCustomCode` lança se a conta já criou códigos próprios demais.
   */
  async create(
    { url, code, expiresAt }: CreateLink,
    userId: number,
    countCustomCode: () => Promise<void>,
  ): Promise<Link> {
    // shortcut: contar e gravar são dois passos, e pedidos simultâneos podem passar
    // até 29 do teto, pelo limite de 30 por hora. Use uma trava se ele precisar ser exato.
    if ((await this.links.countBy({ userId })) >= MAX_LINKS)
      throw new ConflictException(
        `Você já tem ${MAX_LINKS.toLocaleString('pt-BR')} links, o máximo de cada conta. Exclua um para criar outro`,
      );
    for (let attempt = 1; ; attempt++) {
      try {
        const link = await this.links.manager.transaction(async (manager) => {
          const { userId: _, ...link } = await manager.save(
            manager.create(Link, {
              url,
              code: code ?? generateCode(),
              expiresAt: expiresAt ?? null,
              userId,
            }),
          );
          if (await isRetired(manager, link.code, this.retiredCodesKey))
            throw new RetiredCodeError();
          // Por último e antes de gravar: só conta um link que será criado.
          if (code) await countCustomCode();
          return link;
        });
        this.logger.log('Link criado', {
          userId,
          linkId: link.id,
          customCode: Boolean(code),
        });
        return link;
      } catch (error) {
        // A conta foi excluída depois de a sessão ser conferida.
        if (isForeignKeyViolation(error)) throw new UnauthorizedException();
        if (!isUniqueViolation(error) && !(error instanceof RetiredCodeError))
          throw error;
        // A mesma mensagem nos dois casos: a API não diz qual deles é.
        if (code)
          throw new ConflictException('code: já está em uso ou já foi usado');
        if (attempt === MAX_ATTEMPTS) throw error;
      }
    }
  }

  /** `after` é o id do último link da página anterior, mesmo que já excluído. */
  async list(userId: number, after?: number): Promise<LinkPage> {
    const rows = await this.links.find({
      where: { userId, ...(after && { id: LessThan(after) }) },
      order: { id: 'DESC' },
      take: PAGE_SIZE + 1,
    });
    // A linha a mais só diz se há outra página.
    const links = rows.slice(0, PAGE_SIZE);
    return {
      links,
      nextCursor:
        rows.length > PAGE_SIZE ? String(links[PAGE_SIZE - 1].id) : null,
    };
  }

  /**
   * Muda só os campos enviados. O próprio UPDATE compara a URL com a atual, para
   * a data da troca ficar certa mesmo com duas edições simultâneas.
   */
  async update(id: number, userId: number, changes: UpdateLink): Promise<Link> {
    const { raw } = await this.links
      .createQueryBuilder()
      .update()
      .set({
        ...changes,
        ...(changes.url && {
          urlChangedAt: () =>
            'CASE WHEN url = :newUrl THEN "urlChangedAt" ELSE now() END',
        }),
      })
      .where({ id, userId, disabledAt: NOT_DISABLED })
      .setParameter('newUrl', changes.url)
      .returning('*')
      .execute();
    const [row] = raw as Link[];
    if (!row) throw await this.notChanged(id, userId);
    this.logger.log('Link editado', {
      userId,
      linkId: id,
      fields: Object.keys(changes),
    });
    const { userId: _, ...link } = row;
    return link;
  }

  /** O link de outra pessoa dá o mesmo 404 de um que não existe. */
  async remove(id: number, userId: number): Promise<void> {
    const removed = await this.links.manager.transaction(async (manager) => {
      const [linkCode] = await deleteLinks(
        manager,
        { id, userId, disabledAt: NOT_DISABLED },
        this.retiredCodesKey,
      );
      if (!linkCode) return false;
      // As falhas guardam o código, e dele só pode ficar a marca.
      await manager.delete(ClickFailure, { linkCode });
      return true;
    });
    if (!removed) throw await this.notChanged(id, userId);
    this.logger.log('Link excluído', { userId, linkId: id });
  }

  /**
   * `refuseGuessing` lança se quem pergunta já tentou códigos demais. Vem depois de
   * uma consulta só, exista o código ou não: em uma rajada, a resposta que
   * demorasse mais mostraria quais existem.
   */
  async getUrl(
    code: string,
    refuseGuessing: () => Promise<void>,
  ): Promise<string> {
    assertCode(code);
    return this.read(async (manager) => {
      if (!(await manager.existsBy(Link, { code }))) throw linkNotFound();
      await refuseGuessing();
      const link = await manager.findOneBy(Link, activeLink(code));
      if (!link) throw await unavailable(manager, code);
      return link.url;
    });
  }

  /**
   * Uma falha ao gravar não impede o link de abrir: ela fica registrada, e só o
   * clique se perde. Acima do teto de cliques gravados, o link só soma no total e
   * atualiza os aparelhos que já tem. `countNewDevice` conta um aparelho que o link
   * ainda não tem e diz se ele pode entrar na lista.
   * Quem espera demais, ou encontra a fila cheia, também abre o link sem gravar.
   */
  async registerClick(
    code: string,
    referrer: string | null,
    visitor: Visitor,
    countNewDevice: () => Promise<boolean>,
  ): Promise<void> {
    const hadTurn = await this.saving.run(code, async () => {
      let isActive: boolean;
      try {
        isActive = await this.saveClick(
          code,
          referrer,
          visitor,
          countNewDevice,
        );
      } catch (error) {
        await this.saveFailure(code, error as Error & { code?: string });
        return;
      }
      if (!isActive)
        throw await this.read((manager) => unavailable(manager, code));
    });
    // Só no log: uma linha no banco para cada um pesaria ainda mais nele.
    if (!hadTurn)
      this.discarded.add('Cliques não gravados: muitos esperando a vez');
  }

  /**
   * Confere a validade e soma 1 clique em um único UPDATE. Em passos separados,
   * perderia cliques simultâneos e contaria fora do prazo.
   * O clique e o aparelho vão na mesma transação: ou os três ficam, ou nenhum.
   */
  private async saveClick(
    code: string,
    referrer: string | null,
    visitor: Visitor,
    countNewDevice: () => Promise<boolean>,
  ): Promise<boolean> {
    const device = this.devices.describe(visitor);
    return this.links.manager.transaction(async (manager) => {
      await limitStatements(manager, MAX_WRITE);
      await skipDiskWait(manager);
      // Outra operação pode prender o link. O `lock_timeout` de app.module.ts desiste:
      // melhor perder o clique do que não abrir.
      const { raw } = await manager
        .createQueryBuilder()
        .update(Link)
        .set({ clicks: () => 'clicks + 1' })
        .where(activeLink(code))
        .returning(['id', 'userId'])
        .execute();
      const [link] = raw as Pick<Link, 'id' | 'userId'>[];
      if (!link) return false;
      // O UPDATE acima prende o link, então dois cliques nele não chegam juntos aqui:
      // nem passam do teto dele, nem criam duas vezes o mesmo aparelho.
      // shortcut: em links diferentes chegam, e o da conta pode passar em até 4, por
      // MAX_SAVING. Use uma trava se ele precisar ser exato.
      const isFull =
        (await hasMaxSavedClicks(manager, link.id)) ||
        (await this.isAccountFull(manager, link.userId));
      if (!isFull) await manager.insert(Click, { linkId: link.id, referrer });
      const { deviceId } = device;
      if (
        (await manager.existsBy(LinkDevice, { linkId: link.id, deviceId })) ||
        (!isFull && (await countNewDevice()))
      )
        await this.devices.save(manager, link.id, device);
      return true;
    });
  }

  /** Um link sem dono não tem o teto da conta. */
  private async isAccountFull(
    manager: EntityManager,
    userId: Link['userId'],
  ): Promise<boolean> {
    if (!userId) return false;
    if ((this.fullAccounts.get(userId) ?? 0) > Date.now()) return true;
    const isFull = await accountHasMaxSavedClicks(manager, userId);
    if (isFull) this.fullAccounts.set(userId, Date.now() + FULL_ACCOUNT_MEMORY);
    else this.fullAccounts.delete(userId);
    return isFull;
  }

  /**
   * Só o código e a mensagem do erro: outros campos dele trazem dados do clique. O
   * código do link fica só na tabela, de onde sai quando o link é excluído.
   */
  private async saveFailure(
    linkCode: string,
    { code, message }: Error & { code?: string },
  ): Promise<void> {
    this.logger.error('Clique não gravado', {
      errorCode: code,
      reason: message,
    });
    try {
      await this.links.manager.transaction(async (manager) => {
        await limitStatements(manager, MAX_WRITE);
        await skipDiskWait(manager);
        await manager.insert(ClickFailure, {
          linkCode,
          errorCode: code ?? null,
          message: message.slice(0, 500),
        });
      });
    } catch (error) {
      this.logger.error('Falha não gravada', {
        reason: (error as Error).message,
      });
    }
  }

  private get retiredCodesKey(): string {
    return this.config.get('RETIRED_CODES_KEY', { infer: true });
  }

  /** Por que o link não pôde ser editado nem excluído. */
  private async notChanged(id: number, userId: number): Promise<HttpException> {
    return (await this.links.existsBy({ id, userId }))
      ? new ConflictException(
          'Este link foi desativado por quem administra o linkurto e não pode ser editado nem excluído',
        )
      : linkNotFound();
  }

  /** As leituras da rota pública: cada comando tem prazo. */
  private read<T>(run: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.links.manager.transaction(async (manager) => {
      await limitStatements(manager, MAX_READ);
      return run(manager);
    });
  }
}

/** Por que o código não abre: o link foi desativado, expirou ou não existe. */
async function unavailable(
  manager: EntityManager,
  code: string,
): Promise<HttpException> {
  if (await manager.existsBy(Link, { code, disabledAt: NOT_DISABLED }))
    return new GoneException('Link expirado');
  return (await manager.existsBy(Link, { code }))
    ? new LinkDisabledException()
    : linkNotFound();
}

/**
 * LOCAL: acaba com a transação. Na conexão, cancelaria a limpeza e a exclusão de uma
 * conta grande, que podem demorar mais.
 */
async function limitStatements(
  manager: EntityManager,
  ms: number,
): Promise<void> {
  await manager.query(`SET LOCAL statement_timeout = ${ms}`);
}

/**
 * O COMMIT não tem prazo, e esperar um disco lento prenderia a vaga. Em troca, uma queda do
 * banco perde os cliques da última fração de segundo. Só para o que pode se perder.
 */
async function skipDiskWait(manager: EntityManager): Promise<void> {
  await manager.query('SET LOCAL synchronous_commit = off');
}

/** Usa o índice. O custo cresce com os cliques de 24 horas, até uns 4 ms no teto. */
async function hasMaxSavedClicks(
  manager: EntityManager,
  linkId: number,
): Promise<boolean> {
  const rows = await manager.query<unknown[]>(
    `SELECT 1 FROM clicks
     WHERE "linkId" = $1 AND "createdAt" > now() - interval '24 hours'
     OFFSET $2 LIMIT 1`,
    [linkId, MAX_SAVED_CLICKS - 1],
  );
  return rows.length > 0;
}

/**
 * De 35 a 130 ms no teto, com os cliques em 1.000 links. O `OFFSET 0` obriga a usar o
 * índice de cada link: com um JOIN comum, o banco às vezes lê a tabela inteira.
 */
async function accountHasMaxSavedClicks(
  manager: EntityManager,
  userId: number,
): Promise<boolean> {
  const rows = await manager.query<unknown[]>(
    `SELECT 1 FROM links CROSS JOIN LATERAL (
       SELECT 1 FROM clicks
       WHERE "linkId" = links.id AND "createdAt" > now() - interval '24 hours'
       OFFSET 0) AS saved
     WHERE "userId" = $1
     OFFSET $2 LIMIT 1`,
    [userId, MAX_SAVED_CLICKS_PER_ACCOUNT - 1],
  );
  return rows.length > 0;
}

/** O prazo é sempre comparado com o relógio do banco, e não com o da API. */
function activeLink(code: string): FindOptionsWhere<Link>[] {
  return [
    { code, disabledAt: NOT_DISABLED, expiresAt: IsNull() },
    {
      code,
      disabledAt: NOT_DISABLED,
      expiresAt: Raw((column) => `${column} > now()`),
    },
  ];
}

/** Evita consultar o banco com algo que nunca seria um código. */
function assertCode(code: string): void {
  if (!CODE_PATTERN.test(code)) throw linkNotFound();
}
