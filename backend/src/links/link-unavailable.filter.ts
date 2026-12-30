import {
  Catch,
  GoneException,
  NotFoundException,
  type ArgumentsHost,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseExceptionFilter } from '@nestjs/core';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { LinkDisabledException } from './link-disabled.exception.js';

// Nada do pedido nem do link entra nas páginas.
const NOT_FOUND_PAGE = page(
  'Link não encontrado',
  'Este link não existe',
  'Confira se o endereço foi copiado por inteiro. Letras maiúsculas e minúsculas fazem diferença. O link também pode ter sido excluído.',
);
const EXPIRED_PAGE = page(
  'Link expirado',
  'Este link expirou',
  'O prazo definido por quem criou o link já acabou. Se você ainda precisa dele, peça um novo a quem o enviou.',
);
const TOO_MANY_MISSES_PAGE = page(
  'Links bloqueados por enquanto',
  'Não dá para abrir links agora',
  'Espere 15 minutos e abra o link de novo. Ele pode estar certo: o bloqueio vale para todos os links. Isso acontece quando alguém na sua rede, ou você, tenta abrir muitos links que não existem.',
);
const disabledPage = (reportUrl: string) =>
  page(
    'Link desativado',
    'Este link foi desativado',
    `Quem administra o linkurto tirou este link do ar. <a href="${reportUrl}">Veja como denunciar um link ou contestar um bloqueio</a>.`,
  );

function page(title: string, heading: string, text: string): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · linkurto</title>
    <style>
      :root { color-scheme: light dark; }
      body { background: Canvas; color: CanvasText; max-width: 32rem; margin: 4rem auto; padding: 0 1rem; font-family: system-ui, sans-serif; line-height: 1.5; }
    </style>
  </head>
  <body>
    <main>
      <h1>${heading}</h1>
      <p>${text}</p>
    </main>
  </body>
</html>
`;
}

/** Mostra uma página a quem abre o link no navegador; os demais recebem JSON. */
@Catch(NotFoundException, GoneException, ThrottlerException)
export class LinkUnavailableFilter extends BaseExceptionFilter {
  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  override catch(
    exception: NotFoundException | GoneException | ThrottlerException,
    host: ArgumentsHost,
  ): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    response.vary('Accept').set('Cache-Control', 'no-store');

    // Quem aceita os dois do mesmo jeito, como o curl, fica com o JSON.
    if (http.getRequest<Request>().accepts(['json', 'html']) === 'html') {
      response
        .status(exception.getStatus())
        .type('html')
        .send(this.pageFor(exception));
    } else {
      super.catch(exception, host);
    }
  }

  private pageFor(
    exception: NotFoundException | GoneException | ThrottlerException,
  ): string {
    if (exception instanceof ThrottlerException) return TOO_MANY_MISSES_PAGE;
    if (exception instanceof LinkDisabledException) {
      const webUrl = this.config.get('WEB_URL', { infer: true });
      return disabledPage(new URL('/denunciar', webUrl).href);
    }
    return exception instanceof GoneException ? EXPIRED_PAGE : NOT_FOUND_PAGE;
  }
}
