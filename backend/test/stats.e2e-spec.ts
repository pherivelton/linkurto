import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import type { Link } from '../src/links/link.entity.js';
import type { LinkStats } from '../src/links/stats.service.js';

describe('Estatísticas (e2e)', () => {
  let app: NestExpressApplication;
  let ana: ReturnType<typeof request.agent>;
  let ze: ReturnType<typeof request.agent>;
  let link: Link;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0);
  });

  beforeEach(async () => {
    await app.get(DataSource).query('TRUNCATE users, sessions, links, clicks');
    app.get<ThrottlerStorageService>(ThrottlerStorage).onApplicationShutdown();
    ana = await signUp('ana@exemplo.com');
    ze = await signUp('ze@exemplo.com');
    link = await createLink('https://nestjs.com/docs');
  });

  afterAll(async () => {
    await app.close();
  });

  const signUp = async (email: string) => {
    const response = await request(app.getHttpServer())
      .post('/auth/sign-up')
      .send({ email, password: 'Senha-de-teste-1' })
      .expect(201);
    const cookie = response.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';
    return request.agent(app.getHttpServer()).set('Cookie', cookie);
  };

  const createLink = async (url: string): Promise<Link> => {
    const { body } = await ana.post('/links').send({ url }).expect(201);
    return body as Link;
  };

  /** O dia em São Paulo, no formato 2026-12-24. */
  const day = (daysAgo: number): string =>
    new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString('sv-SE', {
      timeZone: 'America/Sao_Paulo',
    });

  /** Registra um clique em outra data, e soma no total, como a API faz. */
  const clickAt = async (
    createdAt: string,
    referrer: string | null = null,
    linkId = link.id,
  ) => {
    const db = app.get(DataSource);
    await db.query('UPDATE links SET clicks = clicks + 1 WHERE id = $1', [
      linkId,
    ]);
    await db.query(
      'INSERT INTO clicks ("linkId", referrer, "createdAt") VALUES ($1, $2, $3)',
      [linkId, referrer, createdAt],
    );
  };

  const getStats = async (query = ''): Promise<LinkStats> => {
    const { body } = await ana
      .get(`/links/${link.id}/stats${query}`)
      .expect(200);
    return body as LinkStats;
  };

  it('sem cliques, devolve 30 dias zerados até hoje', async () => {
    const stats = await getStats();

    expect(stats).toEqual({
      code: link.code,
      url: 'https://nestjs.com/docs',
      total: 0,
      withoutHistory: 0,
      days: Array.from({ length: 30 }, (_, index) => ({
        date: day(29 - index),
        clicks: 0,
      })),
      referrers: [],
    });
  });

  it.each([7, 30, 90])('aceita um período de %i dias', async (days) => {
    // O primeiro dia do período entra inteiro, e o anterior a ele, não.
    await clickAt(`${day(days - 1)}T00:00:00-03:00`, 'dentro.com');
    await clickAt(`${day(days)}T23:59:59-03:00`, 'fora.com');

    const stats = await getStats(`?days=${days}`);

    expect(stats.days).toHaveLength(days);
    expect(stats.days[0]).toEqual({ date: day(days - 1), clicks: 1 });
    expect(stats.days.at(-1)).toEqual({ date: day(0), clicks: 0 });
    expect(stats.referrers).toEqual([{ referrer: 'dentro.com', clicks: 1 }]);
    expect(stats.total).toBe(2);
    expect(stats.withoutHistory).toBe(0);
  });

  it('conta o clique no dia de São Paulo, e não no de UTC', async () => {
    await clickAt(`${day(2)}T22:00:00-03:00`); // em UTC, já é o dia seguinte
    await clickAt(`${day(1)}T00:00:00-03:00`);
    await clickAt(`${day(1)}T23:59:59-03:00`);

    const { days } = await getStats('?days=7');

    expect(days.slice(-3)).toEqual([
      { date: day(2), clicks: 1 },
      { date: day(1), clicks: 2 },
      { date: day(0), clicks: 0 },
    ]);
  });

  it('conta um clique de verdade em hoje, com a origem', async () => {
    await request(app.getHttpServer())
      .get(`/${link.code}`)
      .set('Referer', 'https://github.com/nestjs')
      .expect(302);

    const stats = await getStats();

    expect(stats.total).toBe(1);
    expect(stats.days.at(-1)).toEqual({ date: day(0), clicks: 1 });
    expect(stats.referrers).toEqual([{ referrer: 'github.com', clicks: 1 }]);
  });

  it('devolve as 10 maiores origens, da maior para a menor', async () => {
    const now = new Date().toISOString();
    for (let site = 1; site <= 11; site++) {
      const times = site === 11 ? 3 : 1;
      for (let click = 0; click < times; click++) {
        await clickAt(now, `site${String(site).padStart(2, '0')}.com`);
      }
    }
    await clickAt(now);
    await clickAt(now);

    const { referrers } = await getStats();

    expect(referrers).toHaveLength(10);
    expect(referrers.slice(0, 3)).toEqual([
      { referrer: 'site11.com', clicks: 3 },
      { referrer: null, clicks: 2 },
      { referrer: 'site01.com', clicks: 1 },
    ]);
  });

  it('diz quantos cliques são de antes do histórico', async () => {
    await app
      .get(DataSource)
      .query('UPDATE links SET clicks = 5 WHERE id = $1', [link.id]);
    await clickAt(new Date().toISOString());

    const stats = await getStats();

    expect(stats).toMatchObject({ total: 6, withoutHistory: 5 });
  });

  it('não mistura os cliques de outro link', async () => {
    const other = await createLink('https://nextjs.org');
    await clickAt(new Date().toISOString(), 'github.com', other.id);

    const stats = await getStats();

    expect(stats).toMatchObject({ total: 0, withoutHistory: 0, referrers: [] });
    expect(stats.days.every(({ clicks }) => clicks === 0)).toBe(true);
  });

  it.each([
    'days=0',
    'days=31',
    'days=-7',
    'days=1e1',
    'days=99999999',
    'days=',
    'days=7&days=30',
    "days=7'%20OR%20'1'='1",
  ])('recusa com 400 o período %s', async (query) => {
    await ana.get(`/links/${link.id}/stats?${query}`).expect(400);
  });

  it('recusa com 400 um id inválido', async () => {
    await ana.get('/links/abc/stats').expect(400);
  });

  it('o link de outra pessoa dá o mesmo 404 de um que não existe', async () => {
    const other = await ze.get(`/links/${link.id}/stats`).expect(404);
    const missing = await ze.get('/links/2147483647/stats').expect(404);

    expect(other.body).toEqual(missing.body);
  });

  it('sem login responde 401', async () => {
    await request(app.getHttpServer())
      .get(`/links/${link.id}/stats`)
      .expect(401);
  });
});
