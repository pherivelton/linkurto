import { envSchema } from './env.js';

const DATABASE_URL = 'postgres://user:pass@localhost:5432/db';
// O mínimo para a API iniciar.
const required = {
  DATABASE_URL,
  MAIL_TRANSPORT: 'file',
  WEB_URL: 'http://localhost:3000',
  RETIRED_CODES_KEY: 'k'.repeat(32),
};

describe('envSchema', () => {
  it('usa a porta 3001 quando PORT não é informada', () => {
    expect(envSchema.parse(required)).toEqual({
      ...required,
      PORT: 3001,
      TRUST_PROXY: ['loopback'],
    });
  });

  // Com menos de 3, a parte da recuperação de senha seria zero.
  it.each(['', '0', '2', '10.5', 'muitos'])(
    'rejeita MAIL_DAILY_LIMIT inválida: "%s"',
    (MAIL_DAILY_LIMIT) => {
      expect(
        envSchema.safeParse({ ...required, MAIL_DAILY_LIMIT }).success,
      ).toBe(false);
    },
  );

  it('converte PORT para número', () => {
    expect(envSchema.parse({ ...required, PORT: '4000' }).PORT).toBe(4000);
  });

  it.each([undefined, '', 'nao-e-url', 'https://exemplo.com'])(
    'rejeita DATABASE_URL inválida: %s',
    (value) => {
      expect(
        envSchema.safeParse({ ...required, DATABASE_URL: value }).success,
      ).toBe(false);
    },
  );

  it('aceita uma lista de servidores em TRUST_PROXY', () => {
    const TRUST_PROXY = 'loopback, 203.0.113.7,10.0.0.0/8,2001:db8::/32';
    expect(envSchema.parse({ ...required, TRUST_PROXY }).TRUST_PROXY).toEqual([
      'loopback',
      '203.0.113.7',
      '10.0.0.0/8',
      '2001:db8::/32',
    ]);
  });

  // Confiar em todos deixaria qualquer pessoa inventar o próprio IP.
  it.each([
    'true',
    '1',
    '*',
    '',
    '0.0.0.0/0',
    '::/0',
    '0.0.0.0/1',
    '2800::/8',
    // Todo o IPv4, escrito como IPv6.
    '::ffff:0:0/96',
    '0:0:0:0:0:ffff:0:0/96',
    '::/32',
    '0:0:1::/32',
    'loopback,',
  ])(
    'rejeita TRUST_PROXY que confia em todos ou é inválido: "%s"',
    (TRUST_PROXY) => {
      expect(envSchema.safeParse({ ...required, TRUST_PROXY }).success).toBe(
        false,
      );
    },
  );

  // Sem um padrão: seria fácil publicar gravando os links de senha em arquivo, ou
  // com uma chave que todos conhecem.
  it.each(['MAIL_TRANSPORT', 'WEB_URL', 'RETIRED_CODES_KEY'])(
    'diz que falta %s',
    (name) => {
      const { error } = envSchema.safeParse({ ...required, [name]: undefined });
      expect(error?.issues).toMatchObject([{ path: [name] }]);
    },
  );

  it.each(['', 'curta', 'k'.repeat(31)])(
    'rejeita RETIRED_CODES_KEY com menos de 32 caracteres: "%s"',
    (RETIRED_CODES_KEY) => {
      const { error } = envSchema.safeParse({ ...required, RETIRED_CODES_KEY });
      expect(error?.issues).toMatchObject([{ path: ['RETIRED_CODES_KEY'] }]);
    },
  );

  it.each(['outlook', ''])('rejeita MAIL_TRANSPORT "%s"', (MAIL_TRANSPORT) => {
    expect(envSchema.safeParse({ ...required, MAIL_TRANSPORT }).success).toBe(
      false,
    );
  });

  it.each(['', 'exemplo.com', 'javascript:alert(1)', 'ftp://exemplo.com'])(
    'rejeita WEB_URL inválida: "%s"',
    (WEB_URL) => {
      expect(envSchema.safeParse({ ...required, WEB_URL }).success).toBe(false);
    },
  );

  it('com smtp, diz que faltam SMTP_URL, MAIL_FROM e MAIL_DAILY_LIMIT', () => {
    const { error } = envSchema.safeParse({
      ...required,
      MAIL_TRANSPORT: 'smtp',
    });
    expect(error?.issues).toMatchObject([
      { path: ['SMTP_URL'], message: expect.stringContaining('obrigatória') },
      { path: ['MAIL_FROM'], message: expect.stringContaining('obrigatória') },
      {
        path: ['MAIL_DAILY_LIMIT'],
        message: expect.stringContaining('obrigatória'),
      },
    ]);
  });

  it('com smtp, aceita o servidor, o remetente e a cota', () => {
    const smtp = {
      ...required,
      MAIL_TRANSPORT: 'smtp',
      SMTP_URL: 'smtp://usuario:senha@smtp.exemplo.com:587',
      MAIL_FROM: 'linkurto <nao-responda@exemplo.com>',
      MAIL_DAILY_LIMIT: '100',
    };
    expect(envSchema.parse(smtp)).toMatchObject({
      ...smtp,
      MAIL_DAILY_LIMIT: 100,
    });
  });

  // Em http, quem controla a rede leria o link de senha.
  it.each([
    ['https://exemplo.com', true],
    ['http://127.0.0.1:3000', true],
    ['http://exemplo.com', false],
    ['http://localhost.exemplo.com', false],
  ])('com smtp e WEB_URL %s, aceita: %s', (WEB_URL, accepted) => {
    const { error } = envSchema.safeParse({
      ...required,
      MAIL_TRANSPORT: 'smtp',
      SMTP_URL: 'smtp://smtp.exemplo.com:587',
      MAIL_FROM: 'nao-responda@exemplo.com',
      MAIL_DAILY_LIMIT: '100',
      WEB_URL,
    });
    expect(error?.issues.map(({ path }) => path)).toEqual(
      accepted ? undefined : [['WEB_URL']],
    );
  });

  it('com smtp, uma WEB_URL inválida vira erro de configuração', () => {
    const { error } = envSchema.safeParse({
      ...required,
      MAIL_TRANSPORT: 'smtp',
      WEB_URL: 'exemplo.com',
    });
    expect(error?.issues).toContainEqual(
      expect.objectContaining({ path: ['WEB_URL'] }),
    );
  });

  it('rejeita SMTP_URL que não é de e-mail, sem mostrar a senha', () => {
    const { error } = envSchema.safeParse({
      ...required,
      MAIL_TRANSPORT: 'smtp',
      SMTP_URL: 'https://usuario:segredo@exemplo.com',
      MAIL_FROM: 'nao-responda@exemplo.com',
      MAIL_DAILY_LIMIT: '100',
    });
    expect(error?.issues).toMatchObject([{ path: ['SMTP_URL'] }]);
    expect(String(error)).not.toContain('segredo');
  });
});
