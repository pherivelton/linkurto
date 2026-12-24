import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CODE_PATTERN, generateCode } from './generate-code.js';
import { Link } from './link.entity.js';
import type { CreateLink } from './links.schemas.js';

const MAX_ATTEMPTS = 5;
const UNIQUE_VIOLATION = '23505'; // código de erro do PostgreSQL

@Injectable()
export class LinksService {
  constructor(
    @InjectRepository(Link) private readonly links: Repository<Link>,
  ) {}

  /** Se o código sorteado já existir, sorteia outro. */
  async create({ url }: CreateLink): Promise<Link> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.links.save(
          this.links.create({ url, code: generateCode() }),
        );
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === MAX_ATTEMPTS) throw error;
      }
    }
  }

  findAll(): Promise<Link[]> {
    return this.links.find({ order: { id: 'DESC' } });
  }

  async remove(id: number): Promise<void> {
    const { affected } = await this.links.delete({ id });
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

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
  );
}
