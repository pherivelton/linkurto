import { envSchema } from './env.js';

const DATABASE_URL = 'postgres://user:pass@localhost:5432/db';

describe('envSchema', () => {
  it('usa a porta 3001 quando PORT não é informada', () => {
    expect(envSchema.parse({ DATABASE_URL })).toEqual({
      PORT: 3001,
      DATABASE_URL,
      TRUST_PROXY: ['loopback'],
    });
  });

  it('converte PORT para número', () => {
    expect(envSchema.parse({ DATABASE_URL, PORT: '4000' }).PORT).toBe(4000);
  });

  it.each([undefined, '', 'nao-e-url', 'https://exemplo.com'])(
    'rejeita DATABASE_URL inválida: %s',
    (value) => {
      expect(envSchema.safeParse({ DATABASE_URL: value }).success).toBe(false);
    },
  );

  it('aceita uma lista de servidores em TRUST_PROXY', () => {
    const TRUST_PROXY = 'loopback, 203.0.113.7,10.0.0.0/8,2001:db8::/32';
    expect(envSchema.parse({ DATABASE_URL, TRUST_PROXY }).TRUST_PROXY).toEqual([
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
      expect(envSchema.safeParse({ DATABASE_URL, TRUST_PROXY }).success).toBe(
        false,
      );
    },
  );
});
