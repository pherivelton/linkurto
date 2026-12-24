import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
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

  protected validate(session: SessionRecord): Promise<Account | null> {
    return this.users.findById(Number(session.userId));
  }
}
