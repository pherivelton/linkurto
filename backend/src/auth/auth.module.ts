import { AuthenticationModule } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailModule } from '../mail/mail.module.js';
import { AuthController } from './auth.controller.js';
import { rateLimits } from './rate-limit.js';
import { SessionAuth } from './session-auth.provider.js';
import { Session } from './session.entity.js';
import { TypeOrmSessionStore } from './session.store.js';
import { User } from './user.entity.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [
    MailModule,
    TypeOrmModule.forFeature([User, Session]),
    // Fecha todas as rotas do app: as públicas são marcadas com @Public().
    // Por padrão, 1 dia sem uso encerraria a sessão; idleTtl: 0 desliga isso.
    AuthenticationModule.forRoot({
      session: { absoluteTtl: '7d', idleTtl: 0 },
    }),
    ThrottlerModule.forRoot(rateLimits),
  ],
  controllers: [AuthController],
  providers: [UsersService, TypeOrmSessionStore, SessionAuth],
})
export class AuthModule {}
