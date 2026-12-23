import { envSchema } from './env.js';

const DATABASE_URL = 'postgres://user:pass@localhost:5432/db';

describe('envSchema', () => {
  it('usa a porta 3001 quando PORT não é informada', () => {
    expect(envSchema.parse({ DATABASE_URL })).toEqual({
      PORT: 3001,
      DATABASE_URL,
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
});
