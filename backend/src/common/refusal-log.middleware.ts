import {
  Injectable,
  Logger,
  type NestMiddleware,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RepeatedLog } from './repeated-log.js';

/** Registra os pedidos recusados por limite, venham do guard ou do nosso código. */
@Injectable()
export class RefusalLogMiddleware
  implements NestMiddleware, OnApplicationShutdown
{
  private readonly logger = new Logger('Limites');
  private readonly refused = new RepeatedLog((route, count) =>
    this.logger.warn('Pedidos recusados por limite', { route, count }),
  );

  use(request: Request, response: Response, next: NextFunction): void {
    response.on('finish', () => {
      // O caminho da rota, como /:code, e não o do pedido.
      if (response.statusCode === 429)
        this.refused.add(`${request.method} ${request.route?.path}`);
    });
    next();
  }

  // Só depois de a API responder os pedidos em andamento, que ainda somam.
  onApplicationShutdown(): void {
    this.refused.stop();
  }
}
