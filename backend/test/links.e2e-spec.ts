import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource, type Repository } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { Link } from '../src/links/link.entity.js';

describe('Links (e2e)', () => {
  let app: NestExpressApplication;
  // Duas pessoas logadas, cada uma com o próprio cookie.
  let ana: ReturnType<typeof request.agent>;
  let ze: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      // O hash de verdade é lento de propósito.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    // Uma porta aberta permite requisições simultâneas nos testes.
    await app.listen(0);
  });

  beforeEach(async () => {
    await app.get(DataSource).query('TRUNCATE users, sessions, links');
    // Zera a contagem do limite de tentativas.
    app.get<ThrottlerStorageService>(ThrottlerStorage).onApplicationShutdown();
    ana = await signUp('ana@exemplo.com');
    ze = await signUp('ze@exemplo.com');
  });

  afterAll(async () => {
    await app.close();
  });

  const signUp = async (email: string) => {
    const response = await request(app.getHttpServer())
      .post('/auth/sign-up')
      .send({ email, password: 'senha-de-teste' })
      .expect(201);
    const cookie = response.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';
    return request.agent(app.getHttpServer()).set('Cookie', cookie);
  };

  const createLink = async (url: string, person = ana): Promise<Link> => {
    const { body } = await person.post('/links').send({ url }).expect(201);
    return body as Link;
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
    });
  });

  it.each([
    ['sem url', {}],
    ['texto que não é URL', { url: 'nestjs' }],
    ['protocolo perigoso', { url: 'javascript:alert(1)' }],
    ['URL longa demais', { url: `https://a.com/${'a'.repeat(2048)}` }],
    ['caractere nulo', { url: 'https://a.com/\0' }],
  ])('rejeita com 400: %s', async (_, body) => {
    await ana.post('/links').send(body).expect(400);
  });

  it('lista do mais novo para o mais antigo', async () => {
    const first = await createLink('https://nestjs.com');
    const second = await createLink('https://nextjs.org');

    await ana.get('/links').expect(200).expect([second, first]);
  });

  it('exclui um link, e a segunda exclusão responde 404', async () => {
    const { id } = await createLink('https://nestjs.com');

    await ana.delete(`/links/${id}`).expect(204);
    await ana.get('/links').expect(200).expect([]);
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

    const { body } = await ana.get('/links').expect(200);
    expect(body).toHaveLength(1);
  });

  it('cada pessoa lista só os próprios links', async () => {
    const fromAna = await createLink('https://nestjs.com', ana);
    const fromZe = await createLink('https://nextjs.org', ze);

    await ana.get('/links').expect(200).expect([fromAna]);
    await ze.get('/links').expect(200).expect([fromZe]);
  });

  it('excluir o link de outra pessoa responde como se ele não existisse', async () => {
    const link = await createLink('https://nestjs.com', ana);

    const other = await ze.delete(`/links/${link.id}`).expect(404);
    const missing = await ze.delete('/links/2147483647').expect(404);

    expect(other.body).toEqual(missing.body);
    await ana.get('/links').expect(200).expect([link]);
  });

  it('um link sem dono redireciona, mas não aparece para ninguém', async () => {
    const links = app.get<Repository<Link>>(getRepositoryToken(Link));
    const { id } = await links.save({ code: 'antigo', url: 'https://a.com' });

    await request(app.getHttpServer()).get('/antigo').expect(302);
    await ana.get('/links').expect(200).expect([]);
    await ana.delete(`/links/${id}`).expect(404);
    await request(app.getHttpServer()).get('/antigo').expect(302);
  });

  describe('GET /:code', () => {
    const clicksByCode = async (): Promise<Record<string, number>> => {
      const { body } = await ana.get('/links');
      return Object.fromEntries(
        (body as Link[]).map((link) => [link.code, link.clicks]),
      );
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
  });

  it.each(['abc', '0', '1.5', '1e1', '0x10', '99999999999'])(
    'rejeita id inválido com 400: %s',
    async (id) => {
      await ana.delete(`/links/${id}`).expect(400);
    },
  );
});
