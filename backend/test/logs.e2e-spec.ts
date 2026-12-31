import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { inspect } from 'node:util';
import { EmailConfirmation } from '../src/auth/email-confirmation.js';
import { PasswordRecovery } from '../src/auth/password-recovery.js';
import type { Link } from '../src/links/link.entity.js';
import {
  cookieOf,
  logs,
  mailbox,
  resetApp,
  signUp,
  signUpDone,
  startApp,
} from './start-app.js';

describe('Logs (e2e)', () => {
  const email = 'ana@exemplo.com';
  const password = 'Girafa-azul-toca-7';
  const newPassword = 'Zebra-verde-pula-9';
  const ip = '203.0.113.9';
  const url = 'https://destino.com/pagina';
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetApp(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (path: string, body?: object, cookie = '') =>
    request(app.getHttpServer())
      .post(path)
      .set('X-Forwarded-For', ip)
      .set('Cookie', cookie)
      .send(body);
  const sql = <T = unknown>(query: string) =>
    app.get(DataSource).query<T[]>(query);
  const lastToken = () => mailbox.mails.at(-1)!.link().hash.slice(1);
  const userId = async () =>
    (await sql<{ id: number }>('SELECT id FROM users'))[0].id;

  /** O que o nosso código escreveu, sem as linhas do Nest. */
  const lines = () =>
    logs.entries
      .filter(({ context }) =>
        /^(Auth|Users|Email|Password|Mail|Links)(Controller|Service|Confirmation|Recovery)$/.test(
          context ?? '',
        ),
      )
      .map(({ level, message, params }) => [level, message, params]);

  it('um uso completo deixa uma linha de cada coisa, sem dados pessoais', async () => {
    await post('/auth/sign-up', { email, password }).expect(202);
    await signUpDone(app);
    const id = await userId();
    const confirmation = lastToken();
    await post('/auth/confirm-email', {
      email,
      password,
      token: confirmation,
    }).expect(200);
    const cookie = cookieOf(
      await post('/auth/sign-in', { email, password }).expect(200),
    );
    const create = async (body: object) =>
      (await post('/links', body, cookie).expect(201)).body as Link;
    const own = await create({ url, code: 'codigo-da-ana' });
    const drawn = await create({ url });
    const change = (method: 'patch' | 'delete', link: Link) =>
      request(app.getHttpServer())
        [method](`/links/${link.id}`)
        .set('Cookie', cookie);
    await change('patch', own)
      .send({ url: `${url}2` })
      .expect(200);
    await request(app.getHttpServer())
      .get('/codigo-da-ana')
      .set('X-Forwarded-For', ip)
      .expect(302);
    await change('delete', own).expect(204);
    await change('delete', own).expect(404);
    const changed = cookieOf(
      await post(
        '/auth/change-password',
        { currentPassword: password, newPassword },
        cookie,
      ).expect(204),
    );
    await post('/auth/forgot-password', { email }).expect(202);
    await expect
      .poll(() => mailbox.mails.at(-1)?.subject)
      .toBe('Crie outra senha no linkurto');
    const recovery = lastToken();
    await post('/auth/reset-password', { token: recovery, password }).expect(
      204,
    );
    const [{ passwordHash }] = await sql<{ passwordHash: string }>(
      'SELECT "passwordHash" FROM users',
    );
    const last = cookieOf(
      await post('/auth/sign-in', { email, password }).expect(200),
    );
    await post('/auth/delete-account', { password }, last).expect(204);

    expect(lines()).toEqual([
      ['log', 'Cadastro recebido', { userId: id }],
      ['log', 'E-mail enviado', { subject: 'Confirme seu e-mail no linkurto' }],
      ['log', 'E-mail confirmado', { userId: id }],
      ['log', 'Entrada na conta', { userId: id }],
      ['log', 'Link criado', { userId: id, linkId: own.id, customCode: true }],
      [
        'log',
        'Link criado',
        { userId: id, linkId: drawn.id, customCode: false },
      ],
      ['log', 'Link editado', { userId: id, linkId: own.id, fields: ['url'] }],
      ['log', 'Link excluído', { userId: id, linkId: own.id }],
      ['log', 'Senha trocada', { userId: id }],
      ['log', 'E-mail enviado', { subject: 'Crie outra senha no linkurto' }],
      ['log', 'Senha recuperada', { userId: id }],
      ['log', 'Entrada na conta', { userId: id }],
      ['log', 'Conta excluída', { userId: id }],
    ]);
    const everything = inspect(logs.entries, { depth: null });
    for (const secret of [
      email,
      password,
      newPassword,
      passwordHash,
      confirmation,
      recovery,
      ip,
      'destino.com',
      own.code,
      drawn.code,
      ...[cookie, changed, last].map((pair) => pair.split('=')[1]),
    ]) {
      expect(secret).not.toBe('');
      expect(everything).not.toContain(secret);
    }
  });

  it('um cadastro com o e-mail de uma conta que já existe só registra o aviso', async () => {
    await signUp(app, email);
    logs.clear();

    await post('/auth/sign-up', { email, password }).expect(202);
    await signUpDone(app);

    expect(lines()).toEqual([
      [
        'log',
        'E-mail enviado',
        { subject: 'Você já tem uma conta no linkurto' },
      ],
    ]);
  });

  describe('entrada recusada', () => {
    const refused = (reason: string, id?: number, from: string | null = ip) => [
      ['warn', 'Entrada recusada', { reason, ip: from, userId: id }],
    ];

    it('diz o motivo, o IP e a conta, se ela existir', async () => {
      await signUp(app, email);
      const id = await userId();
      logs.clear();

      await post('/auth/sign-in', { email: 'x@y.com', password }).expect(401);
      expect(lines()).toEqual(refused('no-account'));

      logs.clear();
      await post('/auth/sign-in', { email, password: 'errada' }).expect(401);
      expect(lines()).toEqual(refused('password', id));

      logs.clear();
      await sql('UPDATE users SET "emailVerifiedAt" = NULL');
      await post('/auth/sign-in', { email, password }).expect(401);
      expect(lines()).toEqual(refused('unconfirmed', id));

      logs.clear();
      await sql('UPDATE users SET "disabledAt" = now()');
      await post('/auth/sign-in', { email, password }).expect(403);
      expect(lines()).toEqual(refused('disabled', id));
    });

    it('diz que a senha mudou enquanto a pessoa entrava', async () => {
      await signUp(app, email);
      const id = await userId();
      logs.clear();
      const hasher = app.get(PasswordHasher);
      const verify = hasher.verify.bind(hasher);
      vi.spyOn(hasher, 'verify').mockImplementationOnce(async (...args) => {
        const valid = await verify(...args);
        await sql(`UPDATE users SET "passwordHash" = 'outra'`);
        return valid;
      });

      await post('/auth/sign-in', { email, password }).expect(401);

      expect(lines()).toEqual(refused('changed', id));
    });

    it('um texto no lugar do IP não chega ao log', async () => {
      await post('/auth/sign-in', { email, password })
        .set('X-Forwarded-For', 'texto-inventado')
        .expect(401);

      expect(lines()).toEqual(refused('no-account', undefined, null));
    });
  });

  it('links de e-mail inválidos saem somados, sem uma linha para cada', async () => {
    const token = 'a'.repeat(43);
    for (let i = 0; i < 3; i++) {
      await post('/auth/confirm-email', { email, password, token }).expect(400);
    }
    for (let i = 0; i < 2; i++) {
      await post('/auth/reset-password', { token, password }).expect(400);
    }
    expect(lines()).toEqual([]);

    // Escrevem o que estava somado.
    app.get(EmailConfirmation).onApplicationShutdown();
    app.get(PasswordRecovery).onApplicationShutdown();

    expect(lines()).toEqual([
      ['warn', 'Confirmações recusadas: link inválido', { count: 3 }],
      ['warn', 'Recuperações recusadas: link inválido', { count: 2 }],
    ]);
  });

  it('a confirmação recusada diz o motivo, o IP e a conta', async () => {
    await post('/auth/sign-up', { email, password }).expect(202);
    await signUpDone(app);
    const id = await userId();
    const token = lastToken();
    const refused = (reason: string) => [
      ['warn', 'Confirmação recusada', { reason, ip, userId: id }],
    ];
    const confirm = (body: object) =>
      post('/auth/confirm-email', { email, password, token, ...body });

    logs.clear();
    await confirm({ password: 'errada' }).expect(401);
    expect(lines()).toEqual(refused('password'));

    logs.clear();
    await sql('UPDATE users SET "disabledAt" = now()');
    await confirm({}).expect(403);
    expect(lines()).toEqual(refused('disabled'));
  });

  it('a senha atual errada diz o que a pessoa tentava fazer', async () => {
    const cookie = await signUp(app, email);
    const id = await userId();
    logs.clear();

    await post(
      '/auth/change-password',
      { currentPassword: 'errada', newPassword },
      cookie,
    ).expect(400);
    await post('/auth/delete-account', { password: 'errada' }, cookie).expect(
      400,
    );

    expect(lines()).toEqual(
      ['change-password', 'delete-account'].map((action) => [
        'warn',
        'Senha atual recusada',
        { userId: id, action, ip },
      ]),
    );
  });

  it('a chave dos códigos excluídos só deixa uma linha quando é nova no banco', async () => {
    const start = async (key: string) => {
      logs.clear();
      const other = await startApp({ RETIRED_CODES_KEY: key });
      // Fechar no meio da limpeza a faria falhar.
      await expect
        .poll(() => logs.filter({ message: 'Limpeza concluída' }))
        .toHaveLength(1);
      await other.close();
      return lines();
    };
    const [first, second] = ['primeira-', 'segunda-'].map((k) => k.repeat(5));
    const warning = [
      ['warn', 'Chave dos códigos excluídos nova neste banco', undefined],
    ];

    expect(await start(first)).toEqual(warning);
    expect(await start(first)).toEqual([]);
    expect(await start(second)).toEqual(warning);
    const everything = inspect(logs.entries, { depth: null });
    const marks = await sql<{ hash: string }>(
      "SELECT encode(hash, 'hex') AS hash FROM retired_codes",
    );
    expect(marks).toHaveLength(2);
    for (const secret of [second, ...marks.map(({ hash }) => hash)]) {
      expect(everything).not.toContain(secret);
    }
    // Voltar a chave antiga recupera as marcas dela.
    expect(await start(first)).toEqual([]);
  });
});
