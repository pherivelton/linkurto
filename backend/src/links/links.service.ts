import {
  ConflictException,
  GoneException,
  type HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Raw, Repository, type FindOptionsWhere } from 'typeorm';
import { isUniqueViolation } from '../common/is-unique-violation.js';
import { Click } from './click.entity.js';
import { CODE_PATTERN, generateCode } from './generate-code.js';
import { Link } from './link.entity.js';
import type { CreateLink } from './links.schemas.js';

const MAX_ATTEMPTS = 5;

@Injectable()
export class LinksService {
  constructor(
    @InjectRepository(Link) private readonly links: Repository<Link>,
  ) {}

  /** Um código sorteado que já existe é trocado por outro; um escolhido, não. */
  async create(
    { url, code, expiresAt }: CreateLink,
    userId: number,
  ): Promise<Link> {
    for (let attempt = 1; ; attempt++) {
      try {
        const { userId: _, ...link } = await this.links.save(
          this.links.create({
            url,
            code: code ?? generateCode(),
            expiresAt: expiresAt ?? null,
            userId,
          }),
        );
        return link;
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        if (code) throw new ConflictException('code: já está em uso');
        if (attempt === MAX_ATTEMPTS) throw error;
      }
    }
  }

  findAll(userId: number): Promise<Link[]> {
    return this.links.find({ where: { userId }, order: { id: 'DESC' } });
  }

  /** O link de outra pessoa dá o mesmo 404 de um que não existe. */
  async remove(id: number, userId: number): Promise<void> {
    const { affected } = await this.links.delete({ id, userId });
    if (!affected) throw linkNotFound();
  }

  async getUrl(code: string): Promise<string> {
    assertCode(code);
    const link = await this.links.findOneBy(activeLink(code));
    if (!link) throw await this.unavailable(code);
    return link.url;
  }

  /**
   * Confere a validade, soma 1 clique e devolve a URL, em um único UPDATE. Em
   * passos separados, perderia cliques simultâneos e contaria fora do prazo.
   * O registro do clique vai na mesma transação: ou os dois ficam, ou nenhum.
   */
  async registerClick(code: string, referrer: string | null): Promise<string> {
    assertCode(code);
    const url = await this.links.manager.transaction(async (manager) => {
      const { raw } = await manager
        .createQueryBuilder()
        .update(Link)
        .set({ clicks: () => 'clicks + 1' })
        .where(activeLink(code))
        .returning(['id', 'url'])
        .execute();
      const [link] = raw as Pick<Link, 'id' | 'url'>[];
      if (link) await manager.insert(Click, { linkId: link.id, referrer });
      return link?.url;
    });
    if (url === undefined) throw await this.unavailable(code);
    return url;
  }

  /** Por que o código não abre: o link expirou ou não existe. */
  private async unavailable(code: string): Promise<HttpException> {
    return (await this.links.existsBy({ code }))
      ? new GoneException('Link expirado')
      : linkNotFound();
  }
}

/** O prazo é sempre comparado com o relógio do banco, e não com o da API. */
function activeLink(code: string): FindOptionsWhere<Link>[] {
  return [
    { code, expiresAt: IsNull() },
    { code, expiresAt: Raw((column) => `${column} > now()`) },
  ];
}

function linkNotFound(): NotFoundException {
  return new NotFoundException('Link não encontrado');
}

/** Evita consultar o banco com algo que nunca seria um código. */
function assertCode(code: string): void {
  if (!CODE_PATTERN.test(code)) throw linkNotFound();
}
