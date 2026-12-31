import { defineConfig } from 'vitest/config';

const DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://encurtador:encurtador@localhost:5432/encurtador_test';

// Os testes apagam os dados do banco; isto protege o de desenvolvimento.
if (!new URL(DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('O banco de TEST_DATABASE_URL precisa terminar em "_test".');
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Os arquivos compartilham o mesmo banco, então rodam um de cada vez.
    fileParallelism: false,
    env: {
      DATABASE_URL,
      MAIL_TRANSPORT: 'file',
      MAIL_DAILY_LIMIT: '300',
      WEB_URL: 'http://localhost:3000',
      RETIRED_CODES_KEY: 'chave-de-teste-'.repeat(3),
    },
  },
});
