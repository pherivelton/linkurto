import { PasswordHasher } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { UsersService } from '../src/auth/users.service.js';
import { configureApp } from '../src/configure-app.js';

describe('Login (e2e)', () => {
  const ana = { email: 'ana@exemplo.com', password: 'Girafa-azul-toca-7' };
  let app: NestExpressApplication;

  const startApp = async (trustProxy?: string[]) => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // O hash de verdade é lento de propósito.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    if (trustProxy) app.get(ConfigService).set('TRUST_PROXY', trustProxy);
    configureApp(app);
    await app.init();
  };

  beforeAll(() => startApp());

  beforeEach(async () => {
    await app
      .get(DataSource)
      .query('TRUNCATE users, sessions, links, clicks, link_devices');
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
    [
      'e-mail inválido',
      { ...ana, email: 'ana' },
      'email: deve ser um e-mail válido',
    ],
    [
      '11 caracteres',
      { ...ana, password: 'x7K!p2m#Qz9' },
      'password: deve ter de 12 a 128 caracteres',
    ],
    [
      '129 caracteres',
      { ...ana, password: 'x7K!'.padEnd(129, 'praia verde') },
      'password: deve ter de 12 a 128 caracteres',
    ],
    [
      'sem maiúscula',
      { ...ana, password: 'girafa-azul-toca-7' },
      'password: precisa de uma letra maiúscula',
    ],
    [
      'sem minúscula',
      { ...ana, password: 'GIRAFA-AZUL-TOCA-7' },
      'password: precisa de uma letra minúscula',
    ],
    [
      'sem número',
      { ...ana, password: 'Girafa-azul-toca' },
      'password: precisa de um número',
    ],
    [
      'sem caractere especial',
      { ...ana, password: 'Girafa azul toca 7' },
      'password: precisa de um caractere especial, como ! ou @',
    ],
    [
      'com parte do e-mail',
      { ...ana, password: 'Girafa-ANA-azul-7' },
      'password: não pode ter partes do seu e-mail',
    ],
    [
      'muito comum',
      { ...ana, password: 'Senha@123456' },
      'password: é fácil de adivinhar, escolha uma menos comum',
    ],
    [
      'sem senha',
      { email: ana.email },
      'password: deve ter de 12 a 128 caracteres',
    ],
  ])('recusa o cadastro com 400: %s', async (_, body, message) => {
    const response = await post('/auth/sign-up', body).expect(400);

    expect(response.body.message).toEqual([message]);
    if ('password' in body) expect(response.text).not.toContain(body.password);
  });

  it('a senha pode ter espaços, e eles fazem parte dela', async () => {
    const password = ' Praia verde  mesa 7! ';
    await post('/auth/sign-up', { ...ana, password }).expect(201);

    await post('/auth/sign-in', { ...ana, password }).expect(200);
    await post('/auth/sign-in', {
      ...ana,
      password: 'Praia verde mesa 7!',
    }).expect(401);
  });

  it('diz de uma vez tudo o que falta na senha', async () => {
    const { body } = await post('/auth/sign-up', {
      ...ana,
      password: 'curta',
    }).expect(400);

    expect(body.message).toEqual([
      'password: deve ter de 12 a 128 caracteres',
      'password: precisa de uma letra maiúscula',
      'password: precisa de um número',
      'password: precisa de um caractere especial, como ! ou @',
    ]);
  });

  it('um e-mail gigante é recusado sem travar a API', async () => {
    const parts = Array.from({ length: 9000 }, (_, i) => `q${i + 1000}`);
    const start = performance.now();

    const { body } = await post('/auth/sign-up', {
      email: `${parts.join('.')}@x.co`,
      password: `A1!${'qa'.repeat(18_000)}`,
    }).expect(400);

    // Sem o corte, leva segundos; com ele, poucos milésimos.
    expect(performance.now() - start).toBeLessThan(500);
    expect(body.message).toEqual([
      'email: deve ter no máximo 254 caracteres',
      'password: deve ter de 12 a 128 caracteres',
    ]);
  });

  it.each([12, 128])('aceita senha com %i caracteres', async (length) => {
    await post('/auth/sign-up', {
      ...ana,
      password: 'x7K!p2m#Qz9$'.padEnd(length, ' girafa azul toca violino'),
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

  it('ignora o endereço informado por quem está fora de TRUST_PROXY', async () => {
    await app.close();
    await startApp(['203.0.113.7']);
    try {
      const from = (ip: string) =>
        post('/auth/sign-up', { email: 'invalido' }).set('X-Forwarded-For', ip);
      for (let i = 1; i <= 100; i++) await from(`198.51.100.${i}`).expect(400);

      await from('198.51.100.101').expect(429);
    } finally {
      await app.close();
      await startApp();
    }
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

  it('entrar numa conta antiga não exige senha forte', async () => {
    await app.get(UsersService).register(ana.email, '12345678');

    await post('/auth/sign-in', { ...ana, password: '12345678' }).expect(200);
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

  describe('trocar a senha', () => {
    const newPassword = 'Violino-verde-corre-8';
    const change = (cookie: string, body: object) =>
      post('/auth/change-password', body).set('Cookie', cookie);
    const right = { currentPassword: ana.password, newPassword };

    it('a senha nova passa a valer, e a antiga não entra mais', async () => {
      const cookie = cookieOf(await post('/auth/sign-up', ana));

      const response = await change(cookie, right).expect(204);

      expect(response.text).toBe('');
      await post('/auth/sign-in', ana).expect(401);
      await post('/auth/sign-in', { ...ana, password: newPassword }).expect(
        200,
      );
    });

    it('quem trocou continua com um cookie novo, e todos os outros caem', async () => {
      const cookie = cookieOf(await post('/auth/sign-up', ana));
      const other = cookieOf(await post('/auth/sign-in', ana));
      const ze = { ...ana, email: 'ze@exemplo.com' };
      const fromZe = cookieOf(await post('/auth/sign-up', ze));

      const response = await change(cookie, right).expect(204);

      await me(cookieOf(response)).expect(200);
      await me(cookie).expect(401);
      await me(other).expect(401);
      await me(fromZe).expect(200);
      await post('/auth/sign-in', ze).expect(200);
    });

    it.each([
      [
        'senha atual errada',
        { ...right, currentPassword: 'Girafa-azul-toca-8' },
        ['currentPassword: está incorreta'],
      ],
      [
        'senha atual gigante',
        { ...right, currentPassword: 'a'.repeat(129) },
        ['currentPassword: está incorreta'],
      ],
      [
        'sem a senha atual',
        { newPassword },
        ['currentPassword: é obrigatória'],
      ],
      [
        'senha nova igual à atual',
        { ...right, newPassword: ana.password },
        ['newPassword: deve ser diferente da atual'],
      ],
      [
        'sem a senha nova',
        { currentPassword: ana.password },
        ['newPassword: é obrigatória'],
      ],
      [
        'tudo o que falta na senha nova',
        { ...right, newPassword: 'ana' },
        [
          'newPassword: deve ter de 12 a 128 caracteres',
          'newPassword: precisa de uma letra maiúscula',
          'newPassword: precisa de um número',
          'newPassword: precisa de um caractere especial, como ! ou @',
          'newPassword: não pode ter partes do seu e-mail',
        ],
      ],
      [
        'senha nova muito comum',
        { ...right, newPassword: 'Senha@123456' },
        ['newPassword: é fácil de adivinhar, escolha uma menos comum'],
      ],
    ])('recusa com 400, e nada muda: %s', async (_, body, message) => {
      const cookie = cookieOf(await post('/auth/sign-up', ana));

      const response = await change(cookie, body).expect(400);

      expect([response.body.message].flat()).toEqual(message);
      expect(response.get('Set-Cookie')).toBeUndefined();
      await me(cookie).expect(200);
      await post('/auth/sign-in', ana).expect(200);
    });

    it('de duas trocas ao mesmo tempo, só uma vale', async () => {
      const cookie = cookieOf(await post('/auth/sign-up', ana));
      const invader = cookieOf(await post('/auth/sign-in', ana));
      const hasher = app.get(PasswordHasher);
      const hash = hasher.hash.bind(hasher);
      // A segunda troca passa inteira depois de a primeira conferir a senha.
      vi.spyOn(hasher, 'hash').mockImplementationOnce(async (password) => {
        await change(cookie, right).expect(204);
        return hash(password);
      });

      const { body } = await change(invader, {
        ...right,
        newPassword: 'Tambor-roxo-pula-9',
      }).expect(400);

      expect(body.message).toBe('currentPassword: está incorreta');
      await post('/auth/sign-in', { ...ana, password: newPassword }).expect(
        200,
      );
    });

    it('se a sessão acabar no meio da troca, a senha muda e nenhuma sobra', async () => {
      const cookie = cookieOf(await post('/auth/sign-up', ana));
      const other = cookieOf(await post('/auth/sign-in', ana));
      const hasher = app.get(PasswordHasher);
      const hash = hasher.hash.bind(hasher);
      vi.spyOn(hasher, 'hash').mockImplementationOnce(async (password) => {
        await post('/auth/sign-out').set('Cookie', cookie).expect(204);
        return hash(password);
      });

      const response = await change(cookie, right).expect(204);

      expect(response.get('Set-Cookie')).toBeUndefined();
      await me(cookie).expect(401);
      await me(other).expect(401);
      await post('/auth/sign-in', { ...ana, password: newPassword }).expect(
        200,
      );
    });

    it('na 11ª tentativa da conta, bloqueia até a senha certa', async () => {
      const cookie = cookieOf(await post('/auth/sign-up', ana));
      const wrong = { ...right, currentPassword: 'errada' };
      // Uma senha nova fora das regras não serve para adivinhar: não conta.
      await change(cookie, { ...wrong, newPassword: 'curta' }).expect(400);
      for (let attempt = 1; attempt <= 10; attempt++) {
        // Trocar de aparelho ou de endereço não zera a contagem.
        await change(cookie, wrong)
          .set('X-Forwarded-For', `203.0.113.${attempt}`)
          .expect(400);
      }
      const other = cookieOf(await post('/auth/sign-in', ana).expect(200));

      const { body } = await change(other, right).expect(429);

      expect(body.message).toBe(
        'Muitas tentativas. Espere 15 minutos e tente de novo',
      );
      await me(cookie).expect(200);
      const ze = { ...ana, email: 'ze@exemplo.com' };
      const fromZe = cookieOf(await post('/auth/sign-up', ze));
      await change(fromZe, right).expect(204);
    });

    it('sem login ou a partir de outro site, nada muda', async () => {
      const cookie = cookieOf(await post('/auth/sign-up', ana));

      await post('/auth/change-password', right).expect(401);
      await change(cookie, right)
        .set('Origin', 'https://outro-site.com')
        .expect(403);

      await post('/auth/sign-in', ana).expect(200);
    });
  });

  it('os links curtos continuam públicos', async () => {
    await app
      .get(DataSource)
      .query(`INSERT INTO links (code, url) VALUES ('abc', 'https://a.com')`);

    await request(app.getHttpServer()).get('/abc').expect(302);
    await request(app.getHttpServer()).head('/abc').expect(302);
  });
});
