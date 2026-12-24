import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { Link } from '../src/links/link.entity.js';

describe('Links (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    // Uma porta aberta permite requisições simultâneas nos testes.
    await app.listen(0);
  });

  beforeEach(async () => {
    await app.get<Repository<Link>>(getRepositoryToken(Link)).clear();
  });

  afterAll(async () => {
    await app.close();
  });

  const createLink = async (url: string): Promise<Link> => {
    const { body } = await request(app.getHttpServer())
      .post('/links')
      .send({ url })
      .expect(201);
    return body as Link;
  };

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
    await request(app.getHttpServer()).post('/links').send(body).expect(400);
  });

  it('lista do mais novo para o mais antigo', async () => {
    const first = await createLink('https://nestjs.com');
    const second = await createLink('https://nextjs.org');

    await request(app.getHttpServer())
      .get('/links')
      .expect(200)
      .expect([second, first]);
  });

  it('exclui um link, e a segunda exclusão responde 404', async () => {
    const { id } = await createLink('https://nestjs.com');

    await request(app.getHttpServer()).delete(`/links/${id}`).expect(204);
    await request(app.getHttpServer()).get('/links').expect(200).expect([]);
    await request(app.getHttpServer()).delete(`/links/${id}`).expect(404);
  });

  describe('GET /:code', () => {
    const clicksByCode = async (): Promise<Record<string, number>> => {
      const { body } = await request(app.getHttpServer()).get('/links');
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
      await request(app.getHttpServer()).delete(`/links/${id}`).expect(400);
    },
  );
});
