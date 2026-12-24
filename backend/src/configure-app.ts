import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/** O que vale para o app inteiro, no main.ts e nos testes. */
export function configureApp(app: NestExpressApplication): void {
  // O Next.js roda na mesma máquina e repassa o endereço de quem acessa. Sem
  // isto, o limite de tentativas trataria todo mundo como uma pessoa só.
  app.set('trust proxy', 'loopback');
  app.disable('x-powered-by');
  // Recusa pedidos que o navegador faz a partir de outro site. O Next.js chama
  // a API pelo servidor, sem os cabeçalhos do navegador, e continua passando.
  app.enableCsrfProtection();
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.set({
      // A única página da API é a de link inexistente: só texto e estilo.
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
    });
    next();
  });
}
