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
    await app.init();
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
      createdAt: expect.any(String),
    });
  });

  it.each([
    ['sem url', {}],
    ['texto que não é URL', { url: 'nestjs' }],
    ['protocolo perigoso', { url: 'javascript:alert(1)' }],
    ['URL longa demais', { url: `https://a.com/${'a'.repeat(2048)}` }],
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

  it.each(['abc', '0', '1.5', '99999999999'])(
    'rejeita id inválido com 400: %s',
    async (id) => {
      await request(app.getHttpServer()).delete(`/links/${id}`).expect(400);
    },
  );
});
