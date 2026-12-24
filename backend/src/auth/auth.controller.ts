import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';
import {
  signInSchema,
  signUpSchema,
  type SignIn,
  type SignUp,
} from './auth.schemas.js';
import { UsersService, type Account } from './users.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly signInService: SignInService,
  ) {}

  @Public()
  @Post('sign-up')
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ email: true }) // Aqui não há senha para adivinhar.
  async signUp(
    @Body({ schema: signUpSchema }) { email, password }: SignUp,
  ): Promise<Account> {
    return this.startSession(await this.users.register(email, password));
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  async signIn(
    @Body({ schema: signInSchema }) { email, password }: SignIn,
  ): Promise<Account> {
    const account = await this.users.verify(email, password);
    // A mesma resposta nos dois casos, para não revelar quem tem conta.
    if (!account) throw new UnauthorizedException('E-mail ou senha incorretos');
    return this.startSession(account);
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(): Promise<void> {
    await this.signInService.signOut();
  }

  @Get('me')
  me(@CurrentUser() account: Account): Account {
    return account;
  }

  /** Cria a sessão; o próprio pacote coloca o cookie na resposta. */
  private async startSession(account: Account): Promise<Account> {
    await this.signInService.signIn(String(account.id), { method: 'password' });
    return account;
  }
}
