import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../common/is-unique-violation.js';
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
  async create({ url, code }: CreateLink, userId: number): Promise<Link> {
    for (let attempt = 1; ; attempt++) {
      try {
        const { userId: _, ...link } = await this.links.save(
          this.links.create({ url, code: code ?? generateCode(), userId }),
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
    const link = await this.links.findOneBy({ code });
    if (!link) throw linkNotFound();
    return link.url;
  }

  /**
   * Soma 1 clique e devolve a URL, em um único UPDATE. Ler, somar e salvar em
   * passos separados perderia cliques simultâneos.
   */
  async registerClick(code: string): Promise<string> {
    assertCode(code);
    const { raw } = await this.links
      .createQueryBuilder()
      .update()
      .set({ clicks: () => 'clicks + 1' })
      .where({ code })
      .returning('url')
      .execute();
    const [link] = raw as Pick<Link, 'url'>[];
    if (!link) throw linkNotFound();
    return link.url;
  }
}

function linkNotFound(): NotFoundException {
  return new NotFoundException('Link não encontrado');
}

/** Evita consultar o banco com algo que nunca seria um código. */
function assertCode(code: string): void {
  if (!CODE_PATTERN.test(code)) throw linkNotFound();
}
