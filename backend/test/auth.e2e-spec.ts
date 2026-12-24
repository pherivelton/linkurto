import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

describe('Login (e2e)', () => {
  const ana = { email: 'ana@exemplo.com', password: 'senha-da-ana' };
  let app: NestExpressApplication;

  const startApp = async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // O hash de verdade é lento de propósito.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  };

  beforeAll(startApp);

  beforeEach(async () => {
    await app.get(DataSource).query('TRUNCATE users, sessions, links, clicks');
    // Zera a contagem do limite de tentativas.
    app.get<ThrottlerStorageService>(ThrottlerStorage).onApplicationShutdown();
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (path: string, body?: object) =>
    request(app.getHttpServer()).post(path).send(body);
  const me = (cookie: string) =>
    request(app.getHttpServer()).get('/auth/me').set('Cookie', cookie);
  const cookieOf = (response: request.Response): string =>
    response.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';

  it('cria a conta, já entra e devolve só id e e-mail', async () => {
    const response = await post('/auth/sign-up', ana).expect(201);

    expect(response.body).toEqual({
      id: expect.any(Number),
      email: 'ana@exemplo.com',
    });
    expect(response.get('Set-Cookie')).toEqual([
      expect.stringMatching(
        /^__Host-sid=\S+; Max-Age=604800; Path=\/; HttpOnly; Secure; SameSite=Lax$/,
      ),
    ]);
    await me(cookieOf(response)).expect(200).expect(response.body);
  });

  it.each([
    ['e-mail inválido', { ...ana, email: 'ana' }],
    ['senha com 7 caracteres', { ...ana, password: 'segredo' }],
    ['senha com 129 caracteres', { ...ana, password: 'x'.repeat(129) }],
    ['sem senha', { email: ana.email }],
  ])('recusa o cadastro com 400: %s', async (_, body) => {
    const { text } = await post('/auth/sign-up', body).expect(400);

    if ('password' in body) expect(text).not.toContain(body.password);
  });

  it.each([8, 128])('aceita senha com %i caracteres', async (length) => {
    await post('/auth/sign-up', {
      ...ana,
      password: 'x'.repeat(length),
    }).expect(201);
  });

  it('recusa com 409 um e-mail já cadastrado, mesmo com maiúsculas', async () => {
    await post('/auth/sign-up', ana).expect(201);

    const response = await post('/auth/sign-up', {
      ...ana,
      email: 'ANA@exemplo.com',
    }).expect(409);

    expect(response.get('Set-Cookie')).toBeUndefined();
  });

  it('entra com a senha certa, sem diferenciar maiúsculas no e-mail', async () => {
    const { body } = await post('/auth/sign-up', ana);

    const response = await post('/auth/sign-in', {
      ...ana,
      email: ' Ana@Exemplo.com ',
    }).expect(200);

    expect(response.body).toEqual(body);
    await me(cookieOf(response)).expect(200);
  });

  it('recusa com 400 a entrada sem senha', async () => {
    const { body } = await post('/auth/sign-in', {
      ...ana,
      password: '',
    }).expect(400);

    expect(body.message).toEqual(['password: é obrigatória']);
  });

  it('dá a mesma resposta para e-mail inexistente e senha errada', async () => {
    await post('/auth/sign-up', ana);

    const wrongPassword = await post('/auth/sign-in', {
      ...ana,
      password: 'senha-errada',
    }).expect(401);
    const unknownEmail = await post('/auth/sign-in', {
      ...ana,
      email: 'ze@exemplo.com',
    }).expect(401);

    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(unknownEmail.get('Set-Cookie')).toBeUndefined();
  });

  it('na 11ª tentativa com o mesmo e-mail, bloqueia até a senha certa', async () => {
    const cookie = cookieOf(await post('/auth/sign-up', ana));
    for (let attempt = 1; attempt <= 10; attempt++) {
      const email = attempt % 2 ? ana.email : ' ANA@exemplo.com ';
      await post('/auth/sign-in', { email, password: 'errada' }).expect(401);
    }

    const { body } = await post('/auth/sign-in', ana).expect(429);

    expect(body.message).toBe(
      'Muitas tentativas. Espere 15 minutos e tente de novo',
    );
    // Quem já tinha entrado continua, e os outros e-mails também.
    await me(cookie).expect(200);
    await post('/auth/sign-in', {
      ...ana,
      email: 'ze@exemplo.com',
    }).expect(401);
  });

  it.each(['/auth/sign-up', '/auth/sign-in'])(
    '%s: depois de 100 pedidos do mesmo endereço, bloqueia só ele',
    async (path) => {
      const from = (ip: string, email: string) =>
        post(path, { email }).set('X-Forwarded-For', ip);
      for (let i = 1; i <= 100; i++) {
        await from('203.0.113.1', `invalido-${i}`).expect(400);
      }

      await from('203.0.113.1', 'invalido').expect(429);
      await from('203.0.113.2', 'invalido').expect(400);
    },
  );

  it('depois de sair, o cookie antigo deixa de funcionar', async () => {
    const cookie = cookieOf(await post('/auth/sign-up', ana));
    const other = cookieOf(await post('/auth/sign-in', ana));

    await post('/auth/sign-out').set('Cookie', cookie).expect(204);

    await me(cookie).expect(401);
    await me(other).expect(200); // a sessão de outro navegador continua
  });

  it('sem login, "quem sou eu" e sair respondem 401', async () => {
    await me('').expect(401);
    await me('__Host-sid=inventado').expect(401);
    await post('/auth/sign-out').expect(401);
  });

  it.each([
    ['Origin', 'https://outro-site.com'],
    ['Sec-Fetch-Site', 'cross-site'],
  ])('outro site não consegue criar conta: %s', async (header, value) => {
    await post('/auth/sign-up', ana).set(header, value).expect(403);

    // Entrar com a mesma senha prova que a conta não foi gravada.
    await post('/auth/sign-in', ana).expect(401);
  });

  it('recusa um pedido feito por outro site, e a sessão continua', async () => {
    const cookie = cookieOf(await post('/auth/sign-up', ana));

    await post('/auth/sign-out')
      .set('Cookie', cookie)
      .set('Origin', 'https://outro-site.com')
      .expect(403);

    await me(cookie).expect(200);
  });

  it('a sessão dura 7 dias, mesmo sem uso, e nem um segundo a mais', async () => {
    const cookie = cookieOf(await post('/auth/sign-up', ana));
    const age = (interval: string) =>
      app.get(DataSource).query(
        `UPDATE sessions SET "createdAt" = "createdAt" - $1::interval,
          "lastActiveAt" = "lastActiveAt" - $1::interval,
          "expiresAt" = "expiresAt" - $1::interval`,
        [interval],
      );

    await age('6 days 23 hours');
    await me(cookie).expect(200);
    await age('1 hour');
    await me(cookie).expect(401);
  });

  it('a sessão continua válida quando o backend reinicia', async () => {
    const cookie = cookieOf(await post('/auth/sign-up', ana));

    await app.close();
    await startApp();

    await me(cookie).expect(200);
  });

  it('se a conta deixar de existir, a sessão não vale mais', async () => {
    const cookie = cookieOf(await post('/auth/sign-up', ana));
    await app.get(DataSource).query('DELETE FROM users');

    await me(cookie).expect(401);
  });

  it('os links curtos continuam públicos', async () => {
    await app
      .get(DataSource)
      .query(`INSERT INTO links (code, url) VALUES ('abc', 'https://a.com')`);

    await request(app.getHttpServer()).get('/abc').expect(302);
    await request(app.getHttpServer()).head('/abc').expect(302);
  });
});
