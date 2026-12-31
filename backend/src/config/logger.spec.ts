import { Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { createLogger } from './logger.js';

describe('createLogger', () => {
  /** O que o logger escreve no terminal durante `run`. */
  const written = (
    isProduction: boolean | undefined,
    run: (log: Logger) => void,
  ) => {
    const lines: string[] = [];
    const keep = (text: unknown) => lines.push(String(text)) > 0;
    vi.spyOn(process.stdout, 'write').mockImplementation(keep);
    vi.spyOn(process.stderr, 'write').mockImplementation(keep);
    Logger.overrideLogger(createLogger(isProduction));
    try {
      run(new Logger('Teste'));
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      Logger.overrideLogger(false);
    }
    return lines.join('');
  };

  it('em produção, cada linha é um JSON com os dados em campos', () => {
    const line = written(true, (log) =>
      log.log('Link criado', { userId: 1, linkId: 2 }),
    );

    expect(JSON.parse(line)).toMatchObject({
      level: 'log',
      context: 'Teste',
      message: 'Link criado',
      params: { userId: 1, linkId: 2 },
    });
  });

  it.each([
    ['production', true],
    ['development', false],
  ])('com NODE_ENV=%s, a escolha do JSON é %s', (env, isJson) => {
    vi.stubEnv('NODE_ENV', env);

    const line = written(undefined, (log) => log.log('Link criado'));

    expect(line.startsWith('{')).toBe(isJson);
  });

  it('fora dela, continua em texto', () => {
    const line = written(false, (log) => log.log('Link criado'));

    expect(line).toContain('Link criado');
    expect(() => JSON.parse(line)).toThrow();
  });

  it.each([true, false])(
    'esconde os dados da pessoa em um erro do banco (produção: %s)',
    (isProduction) => {
      const error = new QueryFailedError(
        'SELECT 1 FROM users WHERE email = $1',
        ['ana@exemplo.com'],
        Object.assign(new Error('falhou'), {
          code: '23505',
          detail: 'Key (email)=(ana@exemplo.com) already exists.',
          where: "portal parameter $1 = 'ana@exemplo.com'",
        }),
      );

      const text = written(isProduction, (log) => {
        log.error(error); // Como o Nest faz em um erro 500.
        log.error('Não foi possível limpar', error);
      });

      expect(text).toContain('falhou');
      expect(text).toContain('23505');
      expect(text).not.toContain('ana@exemplo.com');
    },
  );
});
