import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { Injectable, type ExecutionContext } from '@nestjs/common';
import type { Response } from 'express';
import { UsersService, type Account } from './users.service.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: Account;
  }
}

/** Descobre, a cada requisição, de quem é a sessão do cookie. */
@Injectable()
export class SessionAuth extends SessionCookieProvider<Account> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  // O guard só passa aqui nas rotas sem @Public(). O cabeçalho vai antes de
  // conferir a sessão, para valer também nas respostas de erro.
  override authenticate(context: ExecutionContext) {
    context
      .switchToHttp()
      .getResponse<Response>()
      .set('Cache-Control', 'private, no-store');
    return super.authenticate(context);
  }

  protected validate(session: SessionRecord): Promise<Account | null> {
    return this.users.findById(Number(session.userId));
  }
}
