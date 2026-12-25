import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Link } from './link.entity.js';
import { linkNotFound } from './link-not-found.js';

export type LinkStats = {
  code: string;
  url: string;
  /** Todos os cliques, e não só os do período. */
  total: number;
  /** Cliques sem data nem origem: de antes do registro ou já apagados. */
  withoutHistory: number;
  /** Um item por dia do período, até hoje, inclusive os dias sem clique. */
  days: { date: string; clicks: number }[];
  /** As 10 maiores origens do período. Vazia: direto ou desconhecida. */
  referrers: { referrer: string | null; clicks: number }[];
};

// O dia começa à meia-noite de São Paulo, seja qual for o fuso do banco.
const TIME_ZONE = 'America/Sao_Paulo';
const FIRST_DAY = `((now() AT TIME ZONE '${TIME_ZONE}')::date - ($2::int - 1))::timestamp`;

@Injectable()
export class StatsService {
  constructor(
    @InjectRepository(Link) private readonly links: Repository<Link>,
  ) {}

  /** O link de outra pessoa dá o mesmo 404 de um que não existe. */
  async get(id: number, userId: number, period: number): Promise<LinkStats> {
    // Os dois totais saem de uma consulta só, para um clique no meio dela não
    // parecer um clique sem histórico.
    const [link] = await this.links.query<
      Omit<LinkStats, 'days' | 'referrers'>[]
    >(
      `SELECT code, url, clicks AS total,
         clicks - (SELECT count(*) FROM clicks WHERE "linkId" = links.id)::int AS "withoutHistory"
       FROM links WHERE id = $1 AND "userId" = $2`,
      [id, userId],
    );
    if (!link) throw linkNotFound();

    const [days, referrers] = await Promise.all([
      this.links.query<LinkStats['days']>(
        `SELECT to_char(day, 'YYYY-MM-DD') AS date, count(clicks.id)::int AS clicks
         FROM generate_series(${FIRST_DAY}, ${FIRST_DAY} + ($2::int - 1) * interval '1 day', interval '1 day') AS day
         LEFT JOIN clicks ON clicks."linkId" = $1
           AND clicks."createdAt" >= day AT TIME ZONE '${TIME_ZONE}'
           AND clicks."createdAt" < (day + interval '1 day') AT TIME ZONE '${TIME_ZONE}'
         GROUP BY day ORDER BY day`,
        [id, period],
      ),
      this.links.query<LinkStats['referrers']>(
        `SELECT referrer, count(*)::int AS clicks
         FROM clicks
         WHERE "linkId" = $1 AND "createdAt" >= ${FIRST_DAY} AT TIME ZONE '${TIME_ZONE}'
         GROUP BY referrer ORDER BY clicks DESC, referrer LIMIT 10`,
        [id, period],
      ),
    ]);
    return { ...link, days, referrers };
  }
}
