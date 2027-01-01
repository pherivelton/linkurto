import { GoneException, Logger, NotFoundException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  ThrottlerException,
  ThrottlerStorage,
  ThrottlerStorageService,
} from '@nestjs/throttler';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Response } from 'express';
import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource, type Repository } from 'typeorm';
import { Link } from '../src/links/link.entity.js';
import { LinksService, type LinkPage } from '../src/links/links.service.js';
import { RedirectController } from '../src/links/redirect.controller.js';
import { logs, resetApp, signUp, startApp } from './start-app.js';

describe('Links (e2e)', () => {
  let app: NestExpressApplication;
  // Duas pessoas logadas, cada uma com o próprio cookie.
  let ana: ReturnType<typeof request.agent>;
  let ze: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetApp(app);
    ana = await signIn('ana@exemplo.com');
    ze = await signIn('ze@exemplo.com');
  });

  afterAll(async () => {
    await app.close();
  });

  const signIn = async (email: string) => {
    const cookie = await signUp(app, email);
    expect(cookie).not.toBe('');
    return request.agent(app.getHttpServer()).set('Cookie', cookie);
  };

  const createLink = async (url: string, person = ana): Promise<Link> => {
    const { body } = await person.post('/links').send({ url }).expect(201);
    return body as Link;
  };

  const listPage = async (after = '', person = ana): Promise<LinkPage> => {
    const query = after && `?after=${after}`;
    const { body } = await person.get(`/links${query}`).expect(200);
    return body as LinkPage;
  };

  /** A resposta da lista quando todos os links cabem em uma página. */
  const onlyPage = (...links: Link[]) => ({ links, nextCursor: null });

  /** Grava direto no banco: pela API, seriam no máximo 30 por hora. */
  const fill = async (total: number, extra: Partial<Link> = {}) => {
    const { body } = await ana.get('/auth/me').expect(200);
    const { id: userId } = body as { id: number };
    await app.get(DataSource).manager.insert(
      Link,
      Array.from({ length: total }, (_, i) => ({
        code: `cheio-${i}`,
        url: 'https://nestjs.com',
        userId,
        ...extra,
      })),
    );
  };

  it.each(['/links', '/nada12', '/'])(
    'GET %s leva os cabeçalhos de segurança e não revela o framework',
    async (path) => {
      const response = await request(app.getHttpServer())
        .get(path)
        .set('Accept', 'text/html');

      expect(response.get('Content-Security-Policy')).toContain(
        "frame-ancestors 'none'",
      );
      expect(response.get('X-Content-Type-Options')).toBe('nosniff');
      expect(response.get('X-Powered-By')).toBeUndefined();
    },
  );

  it('cria um link com código curto', async () => {
    const link = await createLink('https://nestjs.com/docs?a=1');

    expect(link).toEqual({
      id: expect.any(Number),
      code: expect.stringMatching(/^[A-Za-z0-9]{6}$/),
      url: 'https://nestjs.com/docs?a=1',
      clicks: 0,
      createdAt: expect.any(String),
      expiresAt: null,
      urlChangedAt: null,
      disabledAt: null,
    });
  });

  it.each([
    ['sem url', {}],
    ['texto que não é URL', { url: 'nestjs' }],
    ['protocolo perigoso', { url: 'javascript:alert(1)' }],
    ['URL longa demais', { url: `https://a.com/${'a'.repeat(2048)}` }],
    ['caractere nulo', { url: 'https://a.com/\0' }],
    ['caractere de controle', { url: 'https://a.com/\x01b' }],
    ['caractere de controle C1', { url: 'https://a.com/\x9bb' }],
  ])('rejeita com 400: %s', async (_, body) => {
    await ana.post('/links').send(body).expect(400);
  });

  it('tira tab e quebra de linha da URL, ao criar e ao editar', async () => {
    const { id, url } = await createLink('https://a.com/a\tb\r\nc\n');
    expect(url).toBe('https://a.com/abc');

    const { body } = await ana
      .patch(`/links/${id}`)
      .send({ url: 'https://a.com/d\te\n' })
      .expect(200);
    expect(body.url).toBe('https://a.com/de');
  });

  describe('limite de criação', () => {
    const create = (body: object = { url: 'https://nestjs.com' }) =>
      ana.post('/links').send(body);

    afterEach(() => {
      vi.useRealTimers();
    });

    it('de 40 pedidos ao mesmo tempo, cria 30, e só essa conta espera', async () => {
      // Um pedido inválido não gasta o limite.
      for (const body of [{}, { url: 'nestjs' }])
        await create(body).expect(400);

      const responses = await Promise.all(
        Array.from({ length: 40 }, () => create()),
      );

      const refused = responses.filter(({ status }) => status === 429);
      expect(refused).toHaveLength(10);
      expect(refused[0].body.message).toBe(
        'Você já criou 30 links na última hora. Espere um pouco e tente de novo',
      );
      const { links } = await listPage();
      expect(links).toHaveLength(30);
      const { id, code } = links[0];
      await ana
        .patch(`/links/${id}`)
        .send({ url: 'https://a.com' })
        .expect(200);
      await request(app.getHttpServer()).get(`/${code}`).expect(302);
      await ana.delete(`/links/${id}`).expect(204);
      // Excluir não devolve a vez.
      await create().expect(429);
      await createLink('https://nestjs.com', ze);
    });

    it('um código já usado conta, e uma hora depois dá para criar de novo', async () => {
      const taken = { url: 'https://nestjs.com', code: 'promo' };
      await create(taken).expect(201);
      for (let i = 1; i < 30; i++) await create(taken).expect(409);
      await create().expect(429);

      const now = Date.now();
      vi.useFakeTimers({ toFake: ['Date'], now: now + 59 * 60_000 });
      await create().expect(429);
      vi.setSystemTime(now + 60 * 60_000);
      await create().expect(201);
    });
  });

  describe('teto de links', () => {
    const LIMIT_MESSAGE =
      'Você já tem 1.000 links, o máximo de cada conta. Exclua um para criar outro';

    const total = () => app.get(DataSource).manager.count(Link);

    it('com 1.000 links, recusa outro sem gravar, até a pessoa excluir um', async () => {
      await fill(999);
      const { id } = await createLink('https://nestjs.com');

      const refused = await ana
        .post('/links')
        .send({ url: 'https://nextjs.org' })
        .expect(409);

      expect(refused.body.message).toBe(LIMIT_MESSAGE);
      expect(await total()).toBe(1000);
      await createLink('https://nestjs.com', ze);

      await ana.delete(`/links/${id}`).expect(204);
      await createLink('https://nextjs.org');
      // Mais o do Zé.
      expect(await total()).toBe(1001);
    });

    it.each([
      ['expirados', { expiresAt: new Date(0) }],
      ['desativados', { disabledAt: new Date() }],
    ])('os links %s também contam', async (_, extra) => {
      await fill(1000, extra);

      const refused = await ana
        .post('/links')
        .send({ url: 'https://nextjs.org' })
        .expect(409);

      expect(refused.body.message).toBe(LIMIT_MESSAGE);
    });

    it('quem já passou do teto continua vendo, editando e excluindo', async () => {
      await fill(1002);
      const links: Link[] = [];
      for (let after: string | null = ''; after !== null;) {
        const page = await listPage(after);
        links.push(...page.links);
        after = page.nextCursor;
      }
      expect(new Set(links.map(({ id }) => id)).size).toBe(1002);
      const [first, second] = links;

      await ana
        .patch(`/links/${first.id}`)
        .send({ url: 'https://a.com' })
        .expect(200);
      await ana.delete(`/links/${second.id}`).expect(204);
      await ana.post('/links').send({ url: 'https://a.com' }).expect(409);
      expect(await total()).toBe(1001);
    });
  });

  describe('limites por minuto', () => {
    /** Faz os pedidos ao mesmo tempo e devolve quantos passaram e quais não. */
    const repeat = async (times: number, send: (i: number) => request.Test) => {
      const responses = await Promise.all(
        Array.from({ length: times }, (_, i) => send(i)),
      );
      return {
        accepted: responses.filter(({ status }) => status < 300).length,
        refused: responses.filter(({ status }) => status === 429),
      };
    };

    afterEach(() => {
      vi.useRealTimers();
    });

    it('lista 60 vezes por minuto, sem gastar os outros limites', async () => {
      const { id } = await createLink('https://nestjs.com');

      const { accepted, refused } = await repeat(65, (i) =>
        ana.get(i % 2 ? '/links' : `/links?after=${id}`),
      );

      expect(accepted).toBe(60);
      expect(refused).toHaveLength(5);
      expect(refused[0].body.message).toBe(
        'Muitas consultas em pouco tempo. Espere 1 minuto e tente de novo',
      );
      await ana.get(`/links/${id}/stats`).expect(200);
      await ana
        .patch(`/links/${id}`)
        .send({ url: 'https://a.com' })
        .expect(200);
      await createLink('https://nestjs.com');
      await ze.get('/links').expect(200);

      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
      await ana.get('/links').expect(200);
    });

    it('edita e exclui 60 vezes por minuto, somando os dois', async () => {
      const link = await createLink('https://nestjs.com');
      const removed = await createLink('https://nestjs.com');
      const fromZe = await createLink('https://nestjs.com', ze);
      const edit = (url: string) =>
        ana.patch(`/links/${link.id}`).send({ url });
      // Um pedido inválido não gasta o limite.
      await edit('nestjs').expect(400);
      await ana.delete('/links/abc').expect(400);
      await ana.delete(`/links/${removed.id}`).expect(204);

      const { accepted, refused } = await repeat(64, () =>
        edit('https://a.com'),
      );

      expect(accepted).toBe(59);
      expect(refused).toHaveLength(5);
      expect(refused[0].body.message).toBe(
        'Muitas mudanças em pouco tempo. Espere 1 minuto e tente de novo',
      );
      await edit('https://b.com').expect(429);
      await ana.delete(`/links/${link.id}`).expect(429);
      const { links } = await listPage();
      expect(links).toEqual([
        expect.objectContaining({ id: link.id, url: 'https://a.com' }),
      ]);
      await ana.get(`/links/${link.id}/stats`).expect(200);
      await request(app.getHttpServer()).get(`/${link.code}`).expect(302);
      await ze.delete(`/links/${fromZe.id}`).expect(204);

      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
      await ana.delete(`/links/${link.id}`).expect(204);
    });
  });

  describe('código próprio', () => {
    const create = (code: unknown, person = ana) =>
      person.post('/links').send({ url: 'https://nestjs.com', code });

    it.each(['abc', 'meu-curso', '2026', 'a--b', 'a'.repeat(30)])(
      'cria o link com o código escolhido, que redireciona: %s',
      async (code) => {
        const { body } = await create(code).expect(201);

        expect(body.code).toBe(code);
        await request(app.getHttpServer())
          .get(`/${code}`)
          .expect(302)
          .expect('Location', 'https://nestjs.com');
      },
    );

    it.each([
      ['curto demais', 'ab'],
      ['longo demais', 'a'.repeat(31)],
      ['com maiúscula', 'Promo'],
      ['com acento', 'promoção'],
      ['com espaço', 'meu curso'],
      ['com barra', 'meu/curso'],
      ['com ponto', 'favicon.ico'],
      ['com quebra de linha no fim', 'promo\n'],
      ['com hífen no começo', '-promo'],
      ['com hífen no fim', 'promo-'],
      ['vazio', ''],
      ['que não é texto', 123],
    ])('recusa com 400 um código %s', async (_, code) => {
      const { body } = await create(code).expect(400);

      expect(body.message).toEqual([expect.stringMatching(/^code: /)]);
    });

    it('recusa com 400 todo nome usado por uma rota da API', async () => {
      const { stack } = app.getHttpAdapter().getInstance().router as {
        stack: { route?: { path: string } }[];
      };
      const names = new Set(
        stack.map(({ route }) => /^\/([\w-]+)/.exec(route?.path ?? '')?.[1]),
      );
      names.delete(undefined);
      expect([...names]).toEqual(expect.arrayContaining(['auth', 'links']));

      for (const name of names) await create(name).expect(400);
    });

    it.each([
      'admin',
      'api',
      'confirmar-email',
      'conta',
      'criar-conta',
      'denunciar',
      'entrar',
      'esqueci-a-senha',
      'login',
      'nova-senha',
      'privacidade',
      'senha',
      'suporte',
    ])(
      'recusa com 400 um nome que parece página do sistema: %s',
      async (name) => {
        await create(name).expect(400);
      },
    );

    it('recusa com 409 um código em uso, sem trocar por outro', async () => {
      await create('promo', ana).expect(201);

      await create('promo', ze).expect(409);

      await ze.get('/links').expect(200).expect(onlyPage());
    });

    it('com pedidos simultâneos do mesmo código, só um cria', async () => {
      const responses = await Promise.all(
        Array.from({ length: 10 }, () => create('promo')),
      );

      const count = (status: number) =>
        responses.filter((response) => response.status === status).length;
      expect(count(201)).toBe(1);
      expect(count(409)).toBe(9);
    });

    describe('depois de excluir o link', () => {
      const sql = (text: string) => app.get(DataSource).query(text);
      const remove = ({ id }: Link) => ana.delete(`/links/${id}`);

      it('ninguém usa o código de novo, e a mensagem é a de um em uso', async () => {
        const { body } = await create('promo').expect(201);
        const inUse = await create('promo', ze).expect(409);
        await remove(body).expect(204);

        const fromZe = await create('promo', ze).expect(409);
        const fromAna = await create('promo', ana).expect(409);

        expect(inUse.body.message).toBe('code: já está em uso ou já foi usado');
        expect(fromZe.body).toEqual(inUse.body);
        expect(fromAna.body).toEqual(inUse.body);
        await ze.get('/links').expect(200).expect(onlyPage());
        await request(app.getHttpServer()).get('/promo').expect(404);
      });

      it('no banco fica só uma marca feita com a chave', async () => {
        const { body } = await create('promo').expect(201);
        await create('outro').expect(201);
        await sql(`INSERT INTO click_failures ("linkCode", message)
          VALUES ('promo', 'falhou'), ('outro', 'falhou')`);

        await remove(body).expect(204);

        const hash = createHmac('sha256', process.env.RETIRED_CODES_KEY!)
          .update('promo')
          .digest();
        expect(await sql('SELECT * FROM retired_codes')).toEqual([{ hash }]);
        expect(await sql('SELECT "linkCode" FROM click_failures')).toEqual([
          { linkCode: 'outro' },
        ]);
      });

      it('se a marca não puder ser gravada, o link continua no ar', async () => {
        const { body } = await create('promo').expect(201);
        await sql(`CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql
          AS $$ BEGIN RAISE EXCEPTION 'falha de teste'; END $$`);
        try {
          await sql(`CREATE TRIGGER refuse BEFORE INSERT ON retired_codes
            FOR EACH ROW EXECUTE FUNCTION refuse()`);

          await remove(body).expect(500);
        } finally {
          await sql('DROP FUNCTION refuse CASCADE');
        }

        await ana
          .get('/links')
          .expect(200)
          .expect(onlyPage(body as Link));
        await request(app.getHttpServer()).get('/promo').expect(302);
      });

      it('uma marca que já existe não impede de excluir', async () => {
        // Acontece se a chave for trocada e depois voltar.
        const { body } = await create('promo').expect(201);
        await remove(body).expect(204);
        await sql(`INSERT INTO links (id, code, url, "userId")
          SELECT 1, 'promo', 'https://a.com', id FROM users
          WHERE email = 'ana@exemplo.com'`);

        await ana.delete('/links/1').expect(204);

        await ana.get('/links').expect(200).expect(onlyPage());
      });

      it('quem cria no meio da exclusão não fica com o código', async () => {
        const { body } = await create('promo').expect(201);
        const waiting = (count: number) =>
          vi.waitFor(async () => {
            const rows = await sql(`SELECT 1 FROM pg_stat_activity
              WHERE datname = current_database() AND wait_event_type = 'Lock'`);
            expect(rows).toHaveLength(count);
          }, 5000);
        // Prende a gravação da marca, com o link já apagado. A leitura passa.
        const blocker = app.get(DataSource).createQueryRunner();
        await blocker.startTransaction();
        let requests: Promise<request.Response>[];
        try {
          await blocker.query('LOCK TABLE retired_codes IN EXCLUSIVE MODE');
          const deletion = remove(body).then((response) => response);
          await waiting(1);
          const creation = create('promo', ze).then((response) => response);
          requests = [deletion, creation];
          await waiting(2);
        } finally {
          await blocker.rollbackTransaction();
          await blocker.release();
        }

        const [deletion, creation] = await Promise.all(requests);

        expect(deletion.status).toBe(204);
        expect(creation.status).toBe(409);
        await ze.get('/links').expect(200).expect(onlyPage());
      });
    });

    describe('limite por dia', () => {
      afterEach(() => {
        vi.useRealTimers();
      });

      it('de 25 pedidos ao mesmo tempo, cria 20, e só essa conta espera', async () => {
        const responses = await Promise.all(
          Array.from({ length: 25 }, (_, i) => create(`promo-${i}`)),
        );

        const refused = responses.filter(({ status }) => status === 429);
        expect(refused).toHaveLength(5);
        expect(refused[0].body.message).toBe(
          'code: você já criou 20 links com código próprio nas últimas 24 horas. Sem ele, o link recebe um código sorteado',
        );
        const { links } = await listPage();
        expect(links).toHaveLength(20);
        await create('do-ze', ze).expect(201);
        // O sorteado e a exclusão seguem livres, e excluir não devolve a vez.
        await createLink('https://nestjs.com');
        await ana.delete(`/links/${(links as Link[])[0].id}`).expect(204);
        await create('mais-um').expect(429);
      });

      it('um código recusado não conta, e 24 horas depois dá para criar de novo', async () => {
        for (let i = 1; i < 19; i++) await create(`promo-${i}`).expect(201);
        const { body: link } = await create('promo-19').expect(201);
        await ana.delete(`/links/${link.id}`).expect(204);
        await create('promo-1').expect(409);
        await create('promo-19').expect(409);
        await create('-promo-').expect(400);
        await create('promo-20').expect(201);
        await create('promo-21').expect(429);

        const now = Date.now();
        vi.useFakeTimers({ toFake: ['Date'], now: now + 23 * 60 * 60_000 });
        await create('promo-21').expect(429);
        vi.setSystemTime(now + 24 * 60 * 60_000);
        await create('promo-21').expect(201);
      });

      it('excluir a conta e recriá-la com o mesmo e-mail não zera a contagem', async () => {
        for (let i = 1; i <= 20; i++) await create(`promo-${i}`).expect(201);
        await ana
          .post('/auth/delete-account')
          .send({ password: 'Girafa-azul-toca-7' })
          .expect(204);
        const again = await signIn('Ana@exemplo.com');

        await create('promo-21', again).expect(429);
        await createLink('https://nestjs.com', again);
        await create('do-ze', ze).expect(201);
      });
    });
  });

  describe('validade', () => {
    const create = (expiresAt: unknown) =>
      ana.post('/links').send({ url: 'https://nestjs.com', expiresAt });

    // A API não aceita uma validade no passado.
    const createExpired = async (): Promise<Link> => {
      const link = await createLink('https://nestjs.com');
      link.expiresAt = new Date(Date.now() - 1000);
      await app
        .get<Repository<Link>>(getRepositoryToken(Link))
        .update(link.id, { expiresAt: link.expiresAt });
      return link;
    };

    it('guarda a validade no fuso informado e redireciona até lá', async () => {
      const { body } = await create('2999-12-31T22:00:00-03:00').expect(201);

      expect(body.expiresAt).toBe('3000-01-01T01:00:00.000Z');
      const list = await ana.get('/links').expect(200);
      expect(list.body).toEqual(onlyPage(body as Link));
      await request(app.getHttpServer()).get(`/${body.code}`).expect(302);
      await request(app.getHttpServer()).head(`/${body.code}`).expect(302);
    });

    it.each([
      ['no passado', '2020-01-01T00:00:00Z'],
      ['sem fuso', '2999-12-31T22:00:00'],
      ['só com a data', '2999-12-31'],
      ['com um dia que não existe', '2999-02-30T00:00:00Z'],
      ['que não é data', 'amanhã'],
      ['que não é texto', 32_503_680_000_000],
      ['vazia', ''],
    ])('recusa com 400 uma validade %s', async (_, expiresAt) => {
      const { body } = await create(expiresAt).expect(400);

      expect(body.message).toEqual([expect.stringMatching(/^expiresAt: /)]);
    });

    it('depois da validade responde 410, sem redirecionar nem contar', async () => {
      const link = await createExpired();

      const response = await request(app.getHttpServer())
        .get(`/${link.code}`)
        .expect(410)
        .expect('Cache-Control', 'no-store')
        .expect({ statusCode: 410, message: 'Link expirado', error: 'Gone' });
      expect(response.get('Location')).toBeUndefined();
      const head = await request(app.getHttpServer())
        .head(`/${link.code}`)
        .expect(410);
      expect(head.get('Location')).toBeUndefined();

      const { links } = await listPage();
      expect(links).toEqual([
        expect.objectContaining({
          id: link.id,
          clicks: 0,
          expiresAt: link.expiresAt?.toISOString(),
        }),
      ]);
    });

    it('mostra uma página ao navegador quando o link expirou', async () => {
      const { code } = await createExpired();

      const response = await request(app.getHttpServer())
        .get(`/${code}`)
        .set('Accept', 'text/html')
        .expect(410)
        .expect('Content-Type', /^text\/html; charset=utf-8/)
        .expect('Vary', /Accept/)
        .expect('Cache-Control', 'no-store');

      expect(response.text).toContain('<html lang="pt-BR">');
      expect(response.text).toContain('Este link expirou');
    });

    it('o link expirado mantém o código ocupado, mesmo depois de excluído', async () => {
      const { id } = await createExpired();
      await app
        .get<Repository<Link>>(getRepositoryToken(Link))
        .update(id, { code: 'promo' });
      const reuse = () =>
        ze.post('/links').send({ url: 'https://nestjs.com', code: 'promo' });

      await reuse().expect(409);
      await ana.delete(`/links/${id}`).expect(204);
      await reuse().expect(409);
    });
  });

  describe('edição', () => {
    const FUTURE = '2999-12-31T22:00:00.000Z';
    const edit = (id: number, body: object | string, person = ana) =>
      person
        .patch(`/links/${id}`)
        .set('Content-Type', 'application/json')
        .send(body);
    const open = (code: string) =>
      request(app.getHttpServer())
        .get(`/${code}`)
        .set('Referer', 'https://a.com');
    const saved = async (id: number): Promise<Link> => {
      const { links } = await listPage();
      return links.find((link) => link.id === id)!;
    };
    const setExpiry = (id: number, expiresAt: Date) =>
      app
        .get<Repository<Link>>(getRepositoryToken(Link))
        .update(id, { expiresAt });

    it('muda só a URL, e o próximo acesso já vai para a nova', async () => {
      const link = await createLink('https://nestjs.com');
      const other = await createLink('https://nextjs.org');
      await setExpiry(link.id, new Date(FUTURE));
      await open(link.code).expect('Location', 'https://nestjs.com');

      const { body } = await edit(link.id, { url: 'https://a.com/b' }).expect(
        200,
      );

      expect(body).toEqual({
        ...link,
        url: 'https://a.com/b',
        clicks: 1,
        expiresAt: FUTURE,
        urlChangedAt: expect.any(String),
      });
      const age = Date.now() - new Date(body.urlChangedAt).getTime();
      expect(Math.abs(age)).toBeLessThan(60_000);
      expect(await saved(link.id)).toEqual(body);
      expect(await saved(other.id)).toEqual(other);
      await open(link.code).expect(302).expect('Location', 'https://a.com/b');
    });

    it('muda só a validade, no fuso informado', async () => {
      const link = await createLink('https://nestjs.com');

      const { body } = await edit(link.id, {
        expiresAt: '2999-12-31T19:00:00-03:00',
      }).expect(200);

      expect(body).toEqual({ ...link, expiresAt: FUTURE });
      expect(await saved(link.id)).toEqual(body);
    });

    it('muda os dois de uma vez', async () => {
      const { id } = await createLink('https://nestjs.com');

      const { body } = await edit(id, {
        url: 'https://a.com',
        expiresAt: FUTURE,
      }).expect(200);

      expect(body).toMatchObject({ url: 'https://a.com', expiresAt: FUTURE });
    });

    it('null tira a validade', async () => {
      const link = await createLink('https://nestjs.com');
      await setExpiry(link.id, new Date(FUTURE));

      await edit(link.id, { expiresAt: null }).expect(200).expect(link);

      expect(await saved(link.id)).toEqual(link);
    });

    it('um link expirado aceita outra URL e só volta com outra validade', async () => {
      const { id, code } = await createLink('https://nestjs.com');
      await setExpiry(id, new Date(Date.now() - 1000));

      await edit(id, { url: 'https://a.com' }).expect(200);
      await open(code).expect(410);
      await edit(id, { expiresAt: FUTURE }).expect(200);

      await open(code).expect(302).expect('Location', 'https://a.com');
    });

    it('um link antigo com caractere de controle abre, muda de validade e sai', async () => {
      const { id, code } = await createLink('https://nestjs.com');
      const url = 'https://a.com/\x01b';
      await app
        .get<Repository<Link>>(getRepositoryToken(Link))
        .update(id, { url });

      await open(code).expect(302).expect('Location', 'https://a.com/%01b');
      const { body } = await edit(id, { expiresAt: FUTURE }).expect(200);
      expect(body).toMatchObject({ url, expiresAt: FUTURE });
      await ana.delete(`/links/${id}`).expect(204);
    });

    it('a data da troca só muda quando a URL fica diferente', async () => {
      const { id } = await createLink('https://nestjs.com');

      const same = await edit(id, { url: 'https://nestjs.com' }).expect(200);
      expect(same.body.urlChangedAt).toBeNull();

      const first = await edit(id, { url: 'https://a.com' }).expect(200);
      const again = await edit(id, {
        url: 'https://a.com',
        expiresAt: FUTURE,
      }).expect(200);
      expect(again.body.urlChangedAt).toBe(first.body.urlChangedAt);

      const second = await edit(id, { url: 'https://b.com' }).expect(200);
      expect(new Date(second.body.urlChangedAt).getTime()).toBeGreaterThan(
        new Date(first.body.urlChangedAt).getTime(),
      );
    });

    it('não mexe nos cliques, nas origens nem nos aparelhos', async () => {
      const { id, code } = await createLink('https://nestjs.com');
      await open(code).expect(302);
      await open(code).expect(302);
      const read = async () => {
        const stats = await ana.get(`/links/${id}/stats`).expect(200);
        const devices = await ana.get(`/links/${id}/devices`).expect(200);
        const { url: _, ...numbers } = stats.body;
        const { url: __, ...visitors } = devices.body;
        return { numbers, visitors };
      };
      const before = await read();
      expect(before.numbers.total).toBe(2);
      expect(before.visitors.devices).not.toHaveLength(0);

      await edit(id, { url: 'https://a.com', expiresAt: FUTURE }).expect(200);

      expect(await read()).toEqual(before);
    });

    it.each([
      ['sem nenhum campo', {}],
      ['que não é um objeto', '[]'],
      ['com o código', { url: 'https://a.com', code: 'outro' }],
      ['com os cliques', { url: 'https://a.com', clicks: 999 }],
      ['com outra pessoa dona', { url: 'https://a.com', userId: 1 }],
      ['com um protocolo perigoso', { url: 'javascript:alert(1)' }],
      ['com a URL longa demais', { url: `https://a.com/${'a'.repeat(2048)}` }],
      ['com caractere nulo na URL', { url: 'https://a.com/\0' }],
      ['com caractere de controle na URL', { url: 'https://a.com/\x01b' }],
      ['com a URL nula', { url: null }],
      ['com a validade no passado', { expiresAt: '2020-01-01T00:00:00Z' }],
      ['com a validade sem fuso', { expiresAt: '2999-12-31T22:00:00' }],
      ['com a validade vazia', { expiresAt: '' }],
      [
        'com só um dos campos errado',
        { url: 'https://a.com', expiresAt: 'amanhã' },
      ],
    ])('recusa com 400 um pedido %s, e nada muda', async (_, body) => {
      const link = await createLink('https://nestjs.com');

      await edit(link.id, body).expect(400);

      expect(await saved(link.id)).toEqual(link);
    });

    it.each([
      [{}, 'envie url, expiresAt ou os dois'],
      [
        { url: 'https://a.com', code: 'outro' },
        'só url e expiresAt podem ser mudados',
      ],
      [{ url: 'nestjs' }, 'url: deve ser uma URL http ou https válida'],
      [
        { expiresAt: '2020-01-01T00:00:00Z' },
        'expiresAt: deve ser uma data no futuro',
      ],
    ])('diz só o que %j tem de errado', async (body, message) => {
      const { id } = await createLink('https://nestjs.com');

      const response = await edit(id, body).expect(400);

      expect(response.body.message).toEqual([message]);
    });

    it('o link de outra pessoa responde como se não existisse', async () => {
      const link = await createLink('https://nestjs.com', ana);
      const body = { url: 'https://golpe.com' };

      const other = await edit(link.id, body, ze).expect(404);
      const missing = await edit(2_147_483_647, body, ze).expect(404);

      expect(other.body).toEqual(missing.body);
      expect(await saved(link.id)).toEqual(link);
    });

    it('sem login responde 401, e nada muda', async () => {
      const link = await createLink('https://nestjs.com');

      await request(app.getHttpServer())
        .patch(`/links/${link.id}`)
        .send({ url: 'https://golpe.com' })
        .expect(401);

      expect(await saved(link.id)).toEqual(link);
    });

    it('um link sem dono não pode ser editado', async () => {
      const links = app.get<Repository<Link>>(getRepositoryToken(Link));
      const { id } = await links.save({ code: 'antigo', url: 'https://a.com' });

      await edit(id, { url: 'https://golpe.com' }).expect(404);

      await open('antigo').expect('Location', 'https://a.com');
    });
  });

  describe('registro de cliques', () => {
    const open = (code: string, referer?: string) => {
      const visit = request(app.getHttpServer()).get(`/${code}`);
      return referer === undefined ? visit : visit.set('Referer', referer);
    };
    const savedClicks = (): Promise<{ linkId: number; referrer: string }[]> =>
      app
        .get(DataSource)
        .query('SELECT "linkId", referrer FROM clicks ORDER BY id');
    const total = async () => {
      const { links } = await listPage();
      return links[0]?.clicks;
    };

    it('guarda a data e só o domínio de origem', async () => {
      const { id, code } = await createLink('https://nestjs.com');

      await open(code, 'https://github.com/nestjs?email=ana@x.com').expect(302);
      await open(code).expect(302);
      await open(code, "'); DROP TABLE clicks;--").expect(302);

      expect(await savedClicks()).toEqual([
        { linkId: id, referrer: 'github.com' },
        { linkId: id, referrer: null },
        { linkId: id, referrer: null },
      ]);
      expect(await total()).toBe(3);
      const [{ recent }] = await app
        .get(DataSource)
        .query(
          `SELECT bool_and("createdAt" > now() - interval '1 minute') AS recent FROM clicks`,
        );
      expect(recent).toBe(true);
    });

    it('registra todos os acessos simultâneos', async () => {
      const { code } = await createLink('https://nestjs.com');

      await Promise.all(
        Array.from({ length: 30 }, () => open(code).expect(302)),
      );

      expect(await savedClicks()).toHaveLength(30);
      expect(await total()).toBe(30);
    });

    it('do mesmo endereço, conta 60 acessos por minuto a cada link', async () => {
      const link = await createLink('https://nestjs.com');
      const other = await createLink('https://nextjs.org');
      const openFrom = (ip: string, code = link.code) =>
        open(code).set('X-Forwarded-For', ip).expect(302);
      await Promise.all(
        Array.from({ length: 60 }, () => openFrom('203.0.113.1')),
      );

      await openFrom('203.0.113.1').expect('Location', 'https://nestjs.com');
      expect(await savedClicks()).toHaveLength(60);

      await openFrom('203.0.113.2');
      await openFrom('203.0.113.1', other.code);
      expect(await savedClicks()).toHaveLength(62);
      const { links } = await listPage();
      expect(links.map(({ clicks }) => clicks)).toEqual([1, 61]);
    });

    it('do mesmo endereço, conta 300 acessos por minuto somando os links', async () => {
      const links = await Promise.all(
        Array.from({ length: 6 }, (_, i) => createLink(`https://a.com/${i}`)),
      );
      const openAll = async (ip: string, times: number) => {
        for (const { code } of links) {
          await Promise.all(
            Array.from({ length: times }, () =>
              open(code).set('X-Forwarded-For', ip).expect(302),
            ),
          );
        }
      };

      await openAll('203.0.113.1', 51);
      expect(await savedClicks()).toHaveLength(300);

      await openAll('203.0.113.2', 1);
      expect(await savedClicks()).toHaveLength(306);
    }, 20_000); // São 312 acessos de verdade.

    it('um endereço em formato estranho não escapa do limite', async () => {
      const { code } = await createLink('https://nestjs.com');

      await Promise.all(
        Array.from({ length: 61 }, (_, i) =>
          open(code)
            .set('X-Forwarded-For', `203.0.113.1:${50_000 + i}`)
            .expect(302),
        ),
      );

      expect(await savedClicks()).toHaveLength(60);
    });

    it('um bloco IPv6, que é de uma pessoa só, conta como um endereço', async () => {
      const { code } = await createLink('https://nestjs.com');
      const openFrom = (ip: string) =>
        open(code).set('X-Forwarded-For', ip).expect(302);
      await Promise.all(
        Array.from({ length: 61 }, (_, i) => openFrom(`2001:db8::1:${i}`)),
      );

      expect(await savedClicks()).toHaveLength(60);

      await openFrom('2001:db8:0:1::1');
      expect(await savedClicks()).toHaveLength(61);
    });

    /** Conta sem gravar: milhares de acessos de verdade demorariam. */
    const countOnly = async (
      openLinks: (openFrom: (ip: string) => Promise<unknown>) => Promise<void>,
    ) => {
      const service = app.get(LinksService);
      const getUrl = vi.spyOn(service, 'getUrl').mockResolvedValue('');
      const register = vi.spyOn(service, 'registerClick').mockResolvedValue();
      const response = { cookie: vi.fn() } as unknown as Response;
      try {
        await openLinks((ip) =>
          app.get(RedirectController).open('codigo', ip, response),
        );
        return register.mock.calls.length;
      } finally {
        getUrl.mockRestore();
        register.mockRestore();
      }
    };

    it('pedidos que chegam no mesmo instante não passam do limite', async () => {
      const accepted = await countOnly(async (openFrom) => {
        await Promise.all(
          Array.from({ length: 100 }, () => openFrom('203.0.113.1')),
        );
      });

      expect(accepted).toBe(60);
    });

    it('um bloco IPv6 /48 inteiro conta 3.000 acessos por minuto', async () => {
      const { code } = await createLink('https://nestjs.com');
      const accepted = await countOnly(async (openFrom) => {
        for (let i = 0; i < 3000; i++)
          await openFrom(`2001:db8:0:${(i % 100).toString(16)}::1`);
      });
      expect(accepted).toBe(3000);
      const openFrom = (ip: string) =>
        open(code).set('X-Forwarded-For', ip).expect(302);

      await openFrom('2001:db8:0:ffff::1');
      expect(await savedClicks()).toHaveLength(0);

      await openFrom('2001:db8:1::1');
      await openFrom('203.0.113.1');
      expect(await savedClicks()).toHaveLength(2);
    });

    describe('teto de cliques gravados', () => {
      const saveClicks = (linkId: number, count: number, age: string) =>
        app.get(DataSource).query(
          `INSERT INTO clicks ("linkId", "createdAt")
           SELECT $1, now() - $3::interval FROM generate_series(1, $2)`,
          [linkId, count, age],
        );

      it('com 10.000 em 24 horas, os outros abrem e só somam no total', async () => {
        const link = await createLink('https://nestjs.com');
        await saveClicks(link.id, 9_995, '23 hours');

        await Promise.all(
          Array.from({ length: 10 }, () =>
            open(link.code)
              .expect(302)
              .expect('Location', 'https://nestjs.com'),
          ),
        );

        expect(await savedClicks()).toHaveLength(10_000);
        expect(await total()).toBe(10);
      });

      it('não conta os de outro link nem os de mais de 24 horas', async () => {
        const other = await createLink('https://nextjs.org');
        const link = await createLink('https://nestjs.com');
        await saveClicks(other.id, 10_000, '1 hour');
        await saveClicks(link.id, 10_000, '25 hours');

        await open(link.code).expect(302);

        expect(await savedClicks()).toHaveLength(20_001);
      });

      it('com 50.000 na conta em 24 horas, nenhum link dela grava mais', async () => {
        const full = await createLink('https://nextjs.org');
        const link = await createLink('https://nestjs.com');
        const fromZe = await createLink('https://a.com', ze);
        await saveClicks(full.id, 49_999, '23 hours');

        for (let i = 0; i < 2; i++)
          await open(link.code)
            .expect(302)
            .expect('Location', 'https://nestjs.com');
        await open(fromZe.code).expect(302);

        const saved = (await savedClicks()).map(({ linkId }) => linkId);
        expect(saved.filter((id) => id === link.id)).toHaveLength(1);
        expect(saved.filter((id) => id === fromZe.id)).toHaveLength(1);
        const { links } = await listPage();
        expect(links.map(({ clicks }) => clicks)).toEqual([2, 0]);
      }, 20_000); // Grava 50 mil linhas.

      it('com a conta cheia, só conta os cliques dela de novo depois de 1 minuto', async () => {
        const link = await createLink('https://nestjs.com');
        const other = await createLink('https://nextjs.org');
        await saveClicks(other.id, 50_000, '1 hour');
        await open(link.code).expect(302);
        await app.get(DataSource).query('TRUNCATE clicks');
        const now = Date.now();
        vi.useFakeTimers({ toFake: ['Date'], now: now + 50_000 });
        try {
          await open(link.code).expect(302);
          expect(await savedClicks()).toHaveLength(0);

          vi.setSystemTime(now + 61_000);
          await open(link.code).expect(302);
          expect(await savedClicks()).toHaveLength(1);
        } finally {
          vi.useRealTimers();
        }
      }, 20_000); // Grava 50 mil linhas.

      it('não conta os da conta com mais de 24 horas', async () => {
        const other = await createLink('https://nextjs.org');
        const link = await createLink('https://nestjs.com');
        await saveClicks(other.id, 50_000, '25 hours');

        await open(link.code).expect(302);

        expect(await savedClicks()).toHaveLength(50_001);
      }, 20_000); // Grava 50 mil linhas.
    });

    describe('se o registro falhar', () => {
      const savedFailures = () =>
        app
          .get(DataSource)
          .query('SELECT "linkCode", "errorCode", message FROM click_failures');

      /** Faz o banco recusar o clique que não cumpre `check`: o que vem de falha.com. */
      const whileFailing = async (
        run: () => Promise<void>,
        check = "referrer <> 'falha.com'",
      ) => {
        const db = app.get(DataSource);
        await db.query(
          `ALTER TABLE clicks ADD CONSTRAINT falha CHECK (${check})`,
        );
        try {
          await run();
        } finally {
          await db.query('ALTER TABLE clicks DROP CONSTRAINT falha');
        }
      };

      it('o link abre, o total não muda e o motivo fica guardado', async () => {
        const { code } = await createLink('https://nestjs.com');

        await whileFailing(async () => {
          await open(code, 'https://falha.com/')
            .expect(302)
            .expect('Location', 'https://nestjs.com');
        });

        expect(await savedClicks()).toEqual([]);
        expect(await total()).toBe(0);
        expect(await savedFailures()).toEqual([
          {
            linkCode: code,
            errorCode: '23514',
            message:
              'new row for relation "clicks" violates check constraint "falha"',
          },
        ]);
      });

      it('o link abre mesmo se nem o motivo puder ser guardado', async () => {
        const { code } = await createLink('https://nestjs.com');
        const db = app.get(DataSource);

        await whileFailing(async () => {
          await db.query('ALTER TABLE click_failures RENAME TO fora');
          try {
            await open(code, 'https://falha.com/').expect(302);
          } finally {
            await db.query('ALTER TABLE fora RENAME TO click_failures');
          }
        });

        expect(await savedClicks()).toEqual([]);
        // Sem o código do link: depois de excluído, dele só pode ficar a marca.
        expect(logs.filter({ message: 'Clique não gravado' })).toEqual([
          expect.objectContaining({
            level: 'error',
            params: {
              errorCode: '23514',
              reason: expect.stringContaining('violates check constraint'),
            },
          }),
        ]);
        logs.assertLogged({ level: 'error', message: 'Falha não gravada' });
      });

      it('o link abre mesmo se outra operação prender a gravação', async () => {
        const { id, code } = await createLink('https://nestjs.com');
        const other = app.get(DataSource).createQueryRunner();
        await other.startTransaction();
        await other.query('SELECT id FROM links WHERE id = $1 FOR UPDATE', [
          id,
        ]);
        try {
          await open(code).expect(302);
        } finally {
          await other.rollbackTransaction();
          await other.release();
        }

        expect(await savedClicks()).toEqual([]);
        expect(await savedFailures()).toEqual([
          expect.objectContaining({ linkCode: code, errorCode: '55P03' }),
        ]);
      });

      it('o link abre mesmo se o banco demorar para gravar, sem nada preso', async () => {
        const { code } = await createLink('https://nestjs.com');

        // Sem o prazo, o clique seria gravado depois dos 4 segundos.
        await whileFailing(async () => {
          await open(code).expect(302);
        }, "pg_sleep(4)::text = ''");

        expect(await savedClicks()).toEqual([]);
        expect(await total()).toBe(0);
        expect(await savedFailures()).toEqual([
          {
            linkCode: code,
            errorCode: '57014',
            message: 'canceling statement due to statement timeout',
          },
        ]);
      }, 15_000);

      it('o link abre mesmo se o banco demorar para guardar o motivo', async () => {
        const { code } = await createLink('https://nestjs.com');
        const db = app.get(DataSource);

        await whileFailing(async () => {
          await db.query(
            `ALTER TABLE click_failures ADD CONSTRAINT lento CHECK (pg_sleep(4)::text = '')`,
          );
          try {
            await open(code, 'https://falha.com/').expect(302);
          } finally {
            await db.query('ALTER TABLE click_failures DROP CONSTRAINT lento');
          }
        });

        expect(await savedFailures()).toEqual([]);
        expect(logs.filter({ message: 'Falha não gravada' })).toEqual([
          expect.objectContaining({
            params: { reason: 'canceling statement due to statement timeout' },
          }),
        ]);
      }, 15_000);

      // O banco só aceita as linhas de uma transação que não espera o disco.
      const NO_DISK_WAIT = "current_setting('synchronous_commit') = 'off'";

      it('o clique não espera o disco do banco', async () => {
        const { id, code } = await createLink('https://nestjs.com');

        await whileFailing(async () => {
          await open(code).expect(302);
        }, NO_DISK_WAIT);

        expect(await savedClicks()).toEqual([{ linkId: id, referrer: null }]);
      });

      it('guardar o motivo também não espera o disco', async () => {
        const { code } = await createLink('https://nestjs.com');
        const db = app.get(DataSource);

        await whileFailing(async () => {
          await db.query(
            `ALTER TABLE click_failures ADD CONSTRAINT disco CHECK (${NO_DISK_WAIT})`,
          );
          try {
            await open(code, 'https://falha.com/').expect(302);
          } finally {
            await db.query('ALTER TABLE click_failures DROP CONSTRAINT disco');
          }
        });

        expect(await savedFailures()).toEqual([
          expect.objectContaining({ linkCode: code, errorCode: '23514' }),
        ]);
      });

      it('os ajustes de um clique não ficam nas conexões, que o resto também usa', async () => {
        const { code } = await createLink('https://nestjs.com');
        await open(code).expect(302);

        // Ao mesmo tempo, para passar por todas as conexões.
        const db = app.get(DataSource);
        const settings = await Promise.all(
          Array.from({ length: 10 }, () =>
            db.query(
              `SELECT current_setting('statement_timeout') AS timeout,
                 current_setting('synchronous_commit') AS "waitsDisk"`,
            ),
          ),
        );

        expect(settings.flat()).toEqual(
          Array(10).fill({ timeout: '0', waitsDisk: 'on' }),
        );
      });

      it('um link que expira ou some na hora do clique não é uma falha', async () => {
        const { id, code } = await createLink('https://nestjs.com');
        await app
          .get<Repository<Link>>(getRepositoryToken(Link))
          .update(id, { expiresAt: new Date(Date.now() - 1000) });
        // Direto no serviço: a rota já recusaria antes de registrar.
        const click = (linkCode: string) =>
          app
            .get(LinksService)
            .registerClick(
              linkCode,
              null,
              { deviceId: randomUUID(), ip: null, userAgent: undefined },
              () => Promise.resolve(true),
            );

        await expect(click(code)).rejects.toThrow(GoneException);
        await expect(click('naoexiste')).rejects.toThrow(NotFoundException);

        expect(await savedFailures()).toEqual([]);
      });
    });

    describe('com muitos cliques esperando', () => {
      /** Prende os links, abre cada um 5 vezes e espera os cliques encherem as vagas. */
      const whileHeld = async (
        total: number,
        run: (clicks: Promise<unknown>[], code: string) => Promise<void>,
      ) => {
        const links = await Promise.all(
          Array.from({ length: total }, () => createLink('https://nestjs.com')),
        );
        const other = app.get(DataSource).createQueryRunner();
        await other.startTransaction();
        try {
          await other.query('SELECT 1 FROM links FOR UPDATE');
          const clicks = links.flatMap(({ code }) =>
            Array.from({ length: 5 }, () => open(code).expect(302).then()),
          );
          await expect
            .poll(async () => {
              const [{ held }] = await other.manager.query<{ held: number }[]>(
                'SELECT count(*)::int AS held FROM pg_locks WHERE NOT granted',
              );
              return held;
            })
            .toBeGreaterThanOrEqual(Math.min(total, 5));
          await run(clicks, links[0].code);
        } finally {
          await other.rollbackTransaction();
          await other.release();
        }
      };

      it('o login não espera por eles, e nenhum clique se perde', async () => {
        let clicks: Promise<unknown>[] = [];
        let opened = 0;
        await whileHeld(6, async (held) => {
          clicks = held.map((click) => click.then(() => opened++));
          await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({ email: 'ana@exemplo.com', password: 'Girafa-azul-toca-7' })
            .expect(200);
          expect(opened).toBe(0);
        });
        await Promise.all(clicks);

        expect(await savedClicks()).toHaveLength(30);
      });

      it('um link cheio não atrasa os outros, e o clique neles conta', async () => {
        let clicks: Promise<unknown>[] = [];
        let opened = 0;
        await whileHeld(1, async (held) => {
          clicks = held.map((click) => click.then(() => opened++));
          const other = await createLink('https://nextjs.org');
          await open(other.code).expect(302);

          expect(opened).toBe(0);
          expect(await savedClicks()).toEqual([
            { linkId: other.id, referrer: null },
          ]);
        });
        await Promise.all(clicks);
      });

      it('quem espera demais abre o link sem gravar, e o motivo sai no log', async () => {
        await whileHeld(1, async (clicks) => {
          await Promise.all(clicks);
        });
        app.get(LinksService).onApplicationShutdown(); // Escreve o que estava somado.

        // Os que tiveram a vez falharam pelo prazo do banco, com a própria linha.
        const failed = logs.filter({ message: 'Clique não gravado' });
        expect(
          logs.filter({ message: /^Cliques não gravados: muitos esperando/ }),
        ).toEqual([
          expect.objectContaining({
            level: 'error',
            params: { count: 5 - failed.length },
          }),
        ]);
        expect(await total()).toBe(0);
      }, 15_000);
    });

    it('escritas presas soltam as conexões, e outra pessoa consegue entrar', async () => {
      const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
      const other = app.get(DataSource).createQueryRunner();
      await other.startTransaction();
      try {
        // Como na exclusão de uma conta: criar um link nela espera acabar.
        await other.query(
          "SELECT 1 FROM users WHERE email = 'ana@exemplo.com' FOR UPDATE",
        );
        const created = Array.from({ length: 12 }, () =>
          ana.post('/links').send({ url: 'https://a.com' }).expect(500).then(),
        );
        await expect
          .poll(async () => {
            const [{ held }] = await other.manager.query<{ held: number }[]>(
              'SELECT count(*)::int AS held FROM pg_locks WHERE NOT granted',
            );
            return held;
          })
          .toBeGreaterThanOrEqual(9);
        await request(app.getHttpServer())
          .post('/auth/sign-in')
          .send({ email: 'ze@exemplo.com', password: 'Girafa-azul-toca-7' })
          .expect(200);
        await Promise.all(created);
      } finally {
        await other.rollbackTransaction();
        await other.release();
        log.mockRestore();
      }
    }, 15_000);

    describe('com o banco lento para ler', () => {
      /** Troca a tabela por uma visão que só mostra os links que cumprem `check`. */
      const whileReading = async (check: string, run: () => Promise<void>) => {
        const db = app.get(DataSource);
        await db.query('ALTER TABLE links RENAME TO fora');
        try {
          await db.query(
            `CREATE VIEW links AS SELECT * FROM fora WHERE ${check}`,
          );
          await run();
        } finally {
          await db.query('DROP VIEW IF EXISTS links');
          await db.query('ALTER TABLE fora RENAME TO links');
        }
      };

      it('abrir links desiste e solta as conexões, e outra pessoa consegue entrar', async () => {
        const { code } = await createLink('https://nestjs.com');
        const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
        const other = app.get(DataSource).createQueryRunner();
        await other.connect();
        try {
          // Sem o prazo, as leituras prenderiam as conexões por mais tempo do que os
          // 3 segundos que o login espera por uma.
          await whileReading("pg_sleep(4)::text = ''", async () => {
            const opened = Array.from({ length: 12 }, () =>
              open(code).expect(500).then(),
            );
            await expect
              .poll(async () => {
                const [{ slow }] = await other.manager.query<
                  { slow: number }[]
                >(
                  `SELECT count(*)::int AS slow FROM pg_stat_activity
                   WHERE datname = current_database() AND wait_event = 'PgSleep'`,
                );
                return slow;
              })
              .toBe(9); // Todas, menos a deste teste.
            await request(app.getHttpServer())
              .post('/auth/sign-in')
              .send({ email: 'ze@exemplo.com', password: 'Girafa-azul-toca-7' })
              .expect(200);
            await Promise.all(opened);
          });
        } finally {
          await other.release();
          log.mockRestore();
        }
      }, 20_000);

      it('descobrir por que um clique não valeu tem o mesmo prazo', async () => {
        const { code } = await createLink('https://nestjs.com');

        // Só quem lê com o prazo vê o link: o clique não o acha, e o motivo sim.
        await whileReading(
          "current_setting('statement_timeout') = '1s'",
          async () => {
            await expect(
              app
                .get(LinksService)
                .registerClick(
                  code,
                  null,
                  { deviceId: randomUUID(), ip: null, userAgent: undefined },
                  () => Promise.resolve(true),
                ),
            ).rejects.toThrow(GoneException);
          },
        );
      });
    });

    it('sem conexão livre no banco, o pedido falha em vez de esperar para sempre', async () => {
      const { code } = await createLink('https://nestjs.com');
      const db = app.get(DataSource);
      const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
      const runners = Array.from({ length: 10 }, () => db.createQueryRunner());
      try {
        await Promise.all(runners.map((runner) => runner.connect()));
        await open(code).expect(500);
      } finally {
        await Promise.all(runners.map((runner) => runner.release()));
        log.mockRestore();
      }

      await open(code).expect(302);
    }, 15_000);

    it('HEAD, link inexistente e link expirado não registram nada', async () => {
      const link = await createLink('https://nestjs.com');
      await request(app.getHttpServer()).head(`/${link.code}`).expect(302);
      await app
        .get<Repository<Link>>(getRepositoryToken(Link))
        .update(link.id, { expiresAt: new Date(Date.now() - 1000) });
      await open(link.code).expect(410);
      await open('naoexiste').expect(404);

      expect(await savedClicks()).toEqual([]);
    });

    it('excluir o link apaga só os cliques dele', async () => {
      const link = await createLink('https://nestjs.com');
      const kept = await createLink('https://nextjs.org');
      await open(link.code).expect(302);
      await open(kept.code).expect(302);

      await ana.delete(`/links/${link.id}`).expect(204);

      expect(await savedClicks()).toEqual([
        { linkId: kept.id, referrer: null },
      ]);
    });
  });

  it('lista do mais novo para o mais antigo', async () => {
    const first = await createLink('https://nestjs.com');
    const second = await createLink('https://nextjs.org');

    await ana.get('/links').expect(200).expect(onlyPage(second, first));
  });

  describe('lista em páginas de 100', () => {
    it('com 100 links, mostra todos e diz que é a última página', async () => {
      await fill(100);

      const { links, nextCursor } = await listPage();

      expect(links).toHaveLength(100);
      expect(nextCursor).toBeNull();
    });

    it('com 101, a segunda página traz o mais antigo', async () => {
      const oldest = await createLink('https://nestjs.com');
      await fill(100);

      const { links, nextCursor } = await listPage();

      expect(links).toHaveLength(100);
      const ids = links.map(({ id }) => id);
      expect(ids).toEqual([...ids].sort((a, b) => b - a));
      expect(nextCursor).toBe(String(ids[99]));
      expect(await listPage(nextCursor!)).toEqual(onlyPage(oldest));
    });

    it('excluir o último de uma página não pula nem repete nenhum', async () => {
      const oldest = await createLink('https://nestjs.com');
      await fill(100);
      const { nextCursor } = await listPage();

      await ana.delete(`/links/${nextCursor}`).expect(204);

      expect(await listPage(nextCursor!)).toEqual(onlyPage(oldest));
    });

    it('depois do último link, a página vem vazia', async () => {
      const { id } = await createLink('https://nestjs.com');

      expect(await listPage(String(id))).toEqual(onlyPage());
    });

    it('o link de outra pessoa no after só mostra os próprios', async () => {
      const own = await createLink('https://nestjs.com');
      const fromZe = await createLink('https://nextjs.org', ze);

      expect(await listPage(String(fromZe.id))).toEqual(onlyPage(own));
    });

    it.each(['', '0', '-1', '1.5', '1e1', 'abc', '2147483648', '1&after=2'])(
      'recusa com 400 o after "%s", sem gastar o limite',
      async (after) => {
        for (let i = 0; i < 61; i++)
          await ana.get(`/links?after=${after}`).expect(400);

        await ana.get('/links').expect(200);
      },
    );
  });

  it('exclui um link, e a segunda exclusão responde 404', async () => {
    const { id } = await createLink('https://nestjs.com');

    await ana.delete(`/links/${id}`).expect(204);
    await ana.get('/links').expect(200).expect(onlyPage());
    await ana.delete(`/links/${id}`).expect(404);
  });

  it('sem login, criar, listar e excluir respondem 401', async () => {
    const { id } = await createLink('https://nestjs.com');
    const anonymous = request(app.getHttpServer());

    await anonymous
      .post('/links')
      .send({ url: 'https://nextjs.org' })
      .expect(401);
    await anonymous.get('/links').expect(401);
    await anonymous.delete(`/links/${id}`).expect(401);

    const { links } = await listPage();
    expect(links).toHaveLength(1);
  });

  it('cada pessoa lista só os próprios links', async () => {
    const fromAna = await createLink('https://nestjs.com', ana);
    const fromZe = await createLink('https://nextjs.org', ze);

    await ana.get('/links').expect(200).expect(onlyPage(fromAna));
    await ze.get('/links').expect(200).expect(onlyPage(fromZe));
  });

  it('excluir o link de outra pessoa responde como se ele não existisse', async () => {
    const link = await createLink('https://nestjs.com', ana);

    const other = await ze.delete(`/links/${link.id}`).expect(404);
    const missing = await ze.delete('/links/2147483647').expect(404);

    expect(other.body).toEqual(missing.body);
    await ana.get('/links').expect(200).expect(onlyPage(link));
  });

  it('um link sem dono redireciona, mas não aparece para ninguém', async () => {
    const links = app.get<Repository<Link>>(getRepositoryToken(Link));
    const { id } = await links.save({ code: 'antigo', url: 'https://a.com' });

    await request(app.getHttpServer()).get('/antigo').expect(302);
    await ana.get('/links').expect(200).expect(onlyPage());
    await ana.delete(`/links/${id}`).expect(404);
    await request(app.getHttpServer()).get('/antigo').expect(302);
  });

  describe('GET /:code', () => {
    const clicksByCode = async (): Promise<Record<string, number>> => {
      const { links } = await listPage();
      return Object.fromEntries(links.map((link) => [link.code, link.clicks]));
    };

    it('redireciona para a URL original e conta só o clique desse link', async () => {
      const link = await createLink('https://nestjs.com/docs?a=1&b=2#topo');
      const other = await createLink('https://nextjs.org');

      await request(app.getHttpServer())
        .get(`/${link.code}`)
        .expect(302)
        .expect('Location', 'https://nestjs.com/docs?a=1&b=2#topo')
        .expect('Cache-Control', 'no-store');

      expect(await clicksByCode()).toEqual({ [link.code]: 1, [other.code]: 0 });
    });

    it('conta todos os cliques simultâneos', async () => {
      const { code } = await createLink('https://nestjs.com');

      await Promise.all(
        Array.from({ length: 30 }, () =>
          request(app.getHttpServer()).get(`/${code}`).expect(302),
        ),
      );

      expect(await clicksByCode()).toEqual({ [code]: 30 });
    });

    it('redireciona requisições HEAD sem contar', async () => {
      const { code } = await createLink('https://nestjs.com');

      await request(app.getHttpServer())
        .head(`/${code}`)
        .expect(302)
        .expect('Location', 'https://nestjs.com');
      await request(app.getHttpServer()).head('/naoexiste').expect(404);

      expect(await clicksByCode()).toEqual({ [code]: 0 });
    });

    it('diferencia maiúsculas de minúsculas', async () => {
      const links = app.get<Repository<Link>>(getRepositoryToken(Link));
      await links.save({ code: 'aB3xK9', url: 'https://nestjs.com' });

      await request(app.getHttpServer()).get('/ab3xk9').expect(404);
      await request(app.getHttpServer()).get('/aB3xK9').expect(302);
    });

    it.each(['naoexiste', 'favicon.ico', '%00', 'a%20b'])(
      'responde 404 para código inexistente: %s',
      async (code) => {
        const link = await createLink('https://nestjs.com');

        await request(app.getHttpServer()).get(`/${code}`).expect(404);

        expect(await clicksByCode()).toEqual({ [link.code]: 0 });
      },
    );

    // O que o Chrome envia ao abrir um endereço.
    const BROWSER_ACCEPT =
      'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';

    it('mostra uma página 404 em português para o navegador', async () => {
      const path = '/%3Cscript%3Ealert(1)%3C%2Fscript%3E';
      const response = await request(app.getHttpServer())
        .get(path)
        .set('Accept', BROWSER_ACCEPT)
        .expect(404)
        .expect('Content-Type', /^text\/html; charset=utf-8/)
        .expect('Vary', /Accept/)
        .expect('Cache-Control', 'no-store');

      expect(response.text).toContain('<html lang="pt-BR">');
      expect(response.text).toContain('Este link não existe');
      expect(response.text).not.toContain('alert(1)');
    });

    it.each(['*/*', 'application/json'])(
      'continua respondendo JSON para quem pede %s',
      async (accept) => {
        await request(app.getHttpServer())
          .get('/naoexiste')
          .set('Accept', accept)
          .expect(404)
          .expect({
            statusCode: 404,
            message: 'Link não encontrado',
            error: 'Not Found',
          });
      },
    );

    it('redireciona o navegador quando o link existe', async () => {
      const { code } = await createLink('https://nestjs.com');

      await request(app.getHttpServer())
        .get(`/${code}`)
        .set('Accept', BROWSER_ACCEPT)
        .expect(302)
        .expect('Location', 'https://nestjs.com');
    });

    describe('limite de códigos que não existem', () => {
      const ATTACKER = '203.0.113.1';
      const visit = (
        code: string,
        ip = ATTACKER,
        method: 'get' | 'head' = 'get',
      ) =>
        request(app.getHttpServer())
          [method](`/${code}`)
          .set('X-Forwarded-For', ip);
      const miss = async (times: number, ip = ATTACKER) => {
        for (let i = 0; i < times; i++) {
          await visit(`nada-${i}`, ip).expect(404);
        }
      };

      const missCounts = () =>
        [
          ...app.get<ThrottlerStorageService>(ThrottlerStorage).storage.keys(),
        ].filter((key) => key.startsWith('miss:'));

      it('depois de 30 em 15 minutos, nenhum código abre, nem os que existem', async () => {
        const { code } = await createLink('https://nestjs.com');
        // GET e HEAD somam na mesma contagem.
        await miss(15);
        for (let i = 15; i < 30; i++) {
          await visit(`nada-${i}`, ATTACKER, 'head').expect(404);
        }
        await visit(code).expect(302);

        await visit('nada-30').expect(429);

        const existing = await visit(code).expect(429);
        const missing = await visit('nada-31').expect(429);
        expect(existing.body).toEqual(missing.body);
        expect(existing.get('Location')).toBeUndefined();
        expect(existing.get('Cache-Control')).toBe('no-store');
        await visit(code, ATTACKER, 'head').expect(429);
        // O único clique é o de antes do bloqueio.
        expect(await clicksByCode()).toEqual({ [code]: 1 });

        await visit(code, '203.0.113.2').expect(302);
      });

      it('volta a abrir depois de 15 minutos', async () => {
        const { code } = await createLink('https://nestjs.com');
        await miss(30);
        await visit('nada-30').expect(429);
        const now = Date.now();
        const clock = vi.spyOn(Date, 'now');

        try {
          clock.mockReturnValue(now + 14 * 60_000);
          await visit(code).expect(429);
          clock.mockReturnValue(now + 15 * 60_000);
          await visit(code).expect(302);
        } finally {
          clock.mockRestore();
        }
      });

      it('o mesmo código repetido conta uma vez só', async () => {
        const { code } = await createLink('https://nestjs.com');

        for (let i = 0; i < 40; i++) await visit('excluido').expect(404);

        await visit(code).expect(302);
      });

      it('o que nunca seria um código não conta', async () => {
        const { code } = await createLink('https://nestjs.com');

        for (let i = 0; i < 40; i++) {
          await visit(`favicon-${i}.ico`).expect(404);
          await visit(`${i}`.padStart(31, 'a')).expect(404);
        }

        await visit(code).expect(302);
      });

      it('um link expirado não conta', async () => {
        const links = app.get<Repository<Link>>(getRepositoryToken(Link));
        await links.save(
          Array.from({ length: 31 }, (_, i) => ({
            code: `velho-${i}`,
            url: 'https://nestjs.com',
            expiresAt: new Date(Date.now() - 1000),
          })),
        );

        for (let i = 0; i < 31; i++) await visit(`velho-${i}`).expect(410);
      });

      it('um bloco IPv6, que é de uma pessoa só, conta como um endereço', async () => {
        await miss(30, '2001:db8::1');

        await visit('nada-30', '2001:db8::2').expect(429);
        await visit('nada-30', '2001:db8:0:1::1').expect(404);
      });

      it('um bloco IPv6 /48 inteiro tenta 300 códigos diferentes', async () => {
        const { code } = await createLink('https://nestjs.com');
        for (let network = 0; network < 10; network++) {
          await Promise.all(
            Array.from({ length: 30 }, (_, i) =>
              visit(`nada-${network}-${i}`, `2001:db8:0:${network}::1`).expect(
                404,
              ),
            ),
          );
        }
        await visit(code, '2001:db8:0:ffff::1').expect(302);

        await visit('nada-300', '2001:db8:0:ffff::1').expect(429);

        await visit(code, '2001:db8:0:fffe::1').expect(429);
        expect(missCounts()).not.toContain('miss:2001:db8:0:fffe::/64');
        await visit(code, '2001:db8:1::1').expect(302);
      });

      it('quem não erra nenhum código não ocupa memória', async () => {
        const { code } = await createLink('https://nestjs.com');

        await visit(code, '2001:db8::1').expect(302);
        await visit(code, '2001:db8:0:1::1', 'head').expect(302);
        await visit('favicon.ico', '203.0.113.1').expect(404);

        expect(missCounts()).toEqual([]);
      });

      it('no bloco /48, um link excluído e muito aberto conta uma vez só', async () => {
        const { code } = await createLink('https://nestjs.com');

        // De 1000 a 1309, cada um é um /64 diferente.
        for (let first = 1000; first < 1310; first += 31) {
          await Promise.all(
            Array.from({ length: 31 }, (_, i) =>
              visit('excluido', `2001:db8:0:${first + i}::1`).expect(404),
            ),
          );
        }

        await visit(code, '2001:db8:0:ffff::1').expect(302);
      });

      it('pedidos simultâneos não passam do limite', async () => {
        const responses = await Promise.all(
          Array.from({ length: 60 }, (_, i) => visit(`nada-${i}`)),
        );

        const statuses = responses.map(({ status }) => status);
        expect(statuses.filter((status) => status === 404)).toHaveLength(30);
        expect(statuses.filter((status) => status === 429)).toHaveLength(30);
      });

      // Direto no controller, para todos chegarem juntos e nesta ordem.
      const check = (code: string) =>
        app.get(RedirectController).check(code, ATTACKER);

      it('em uma rajada, a resposta de um código que existe não se destaca', async () => {
        const { code } = await createLink('https://nestjs.com');
        const codes = Array.from({ length: 100 }, (_, i) => `nada-${i}`);
        codes[50] = code;
        const answered: string[] = [];

        const results = await Promise.allSettled(
          codes.map((code) => check(code).finally(() => answered.push(code))),
        );

        expect(results[50]).toMatchObject({
          status: 'rejected',
          reason: expect.any(ThrottlerException) as unknown,
        });
        // Chegar por último, depois de mais consultas, mostraria que ele existe.
        expect(answered.indexOf(code)).toBeLessThan(90);
      });

      it('um código recusado em uma rajada conta quando é repetido', async () => {
        const burst = Array.from({ length: 100 }, (_, i) => `rajada-${i}`);
        const now = Date.now();
        const clock = vi.spyOn(Date, 'now').mockReturnValue(now);

        try {
          await miss(30);
          clock.mockReturnValue(now + 14 * 60_000);
          await Promise.allSettled(burst.map(check));
          // Os 30 primeiros deixam de contar, e os da rajada ainda não.
          clock.mockReturnValue(now + 15 * 60_000);
          const missing = [];
          for (const code of burst) {
            const error: unknown = await check(code).catch((e: unknown) => e);
            if (error instanceof NotFoundException) missing.push(code);
          }

          expect(missing.length).toBeLessThanOrEqual(30);
        } finally {
          clock.mockRestore();
        }
      });

      it('mostra uma página em português para o navegador', async () => {
        await miss(30);

        const response = await visit('nada-30')
          .set('Accept', BROWSER_ACCEPT)
          .expect(429)
          .expect('Content-Type', /^text\/html; charset=utf-8/)
          .expect('Cache-Control', 'no-store');

        expect(response.text).toContain('Não dá para abrir links agora');
      });
    });
  });

  it.each(['abc', '0', '1.5', '1e1', '0x10', '99999999999'])(
    'rejeita id inválido com 400: %s',
    async (id) => {
      await ana.delete(`/links/${id}`).expect(400);
      await ana
        .patch(`/links/${id}`)
        .send({ url: 'https://nestjs.com' })
        .expect(400);
    },
  );
});
