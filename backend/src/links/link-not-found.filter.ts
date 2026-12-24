import { Catch, NotFoundException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Request, Response } from 'express';

// Texto fixo: nada do endereço entra na página.
const PAGE = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Link não encontrado · linkurto</title>
    <style>
      :root { color-scheme: light dark; }
      body { max-width: 32rem; margin: 4rem auto; padding: 0 1rem; font-family: system-ui, sans-serif; line-height: 1.5; }
    </style>
  </head>
  <body>
    <main>
      <h1>Este link não existe</h1>
      <p>Confira se o endereço foi copiado por inteiro. Letras maiúsculas e minúsculas fazem diferença. O link também pode ter sido excluído.</p>
    </main>
  </body>
</html>
`;

/** Mostra uma página a quem abre o link no navegador; os demais recebem JSON. */
@Catch(NotFoundException)
export class LinkNotFoundFilter extends BaseExceptionFilter<NotFoundException> {
  override catch(exception: NotFoundException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    response.vary('Accept').set('Cache-Control', 'no-store');

    // Quem aceita os dois do mesmo jeito, como o curl, fica com o JSON.
    if (http.getRequest<Request>().accepts(['json', 'html']) === 'html') {
      response.status(404).type('html').send(PAGE);
    } else {
      super.catch(exception, host);
    }
  }
}
