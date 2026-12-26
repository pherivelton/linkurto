import {
  CurrentUser,
  Public,
  SessionService,
  SignInService,
} from '@nestjs/authentication';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  minutes,
  SkipThrottle,
  ThrottlerException,
  ThrottlerGuard,
  ThrottlerStorage,
} from '@nestjs/throttler';
import {
  changePasswordSchema,
  deleteAccountSchema,
  passwordProblems,
  signInSchema,
  signUpSchema,
  type ChangePassword,
  type DeleteAccount,
  type SignIn,
  type SignUp,
} from './auth.schemas.js';
import { TOO_MANY_ATTEMPTS } from './rate-limit.js';
import { UsersService, type Account } from './users.service.js';

const PASSWORD_ATTEMPTS = 10; // de cada conta, a cada 15 minutos

@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly signInService: SignInService,
    private readonly sessions: SessionService,
    @Inject(ThrottlerStorage) private readonly attempts: ThrottlerStorage,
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

  @Post('change-password')
  @HttpCode(204)
  async changePassword(
    @Body({ schema: changePasswordSchema })
    { currentPassword, newPassword }: ChangePassword,
    @CurrentUser() { id, email }: Account,
  ): Promise<void> {
    const problems = passwordProblems(email, newPassword);
    if (problems.length > 0) {
      throw new BadRequestException(
        problems.map((text) => `newPassword: ${text}`),
      );
    }
    await this.countPasswordAttempt(id);
    if (!(await this.users.changePassword(id, currentPassword, newPassword))) {
      // Não é 401: a tela trataria como sessão encerrada.
      throw new BadRequestException('currentPassword: está incorreta');
    }
    // O cookie de quem trocou também muda: alguém pode ter copiado o antigo.
    const own = await this.signInService.rotateSession();
    await this.sessions.revokeAll(String(id), { except: own?.session.id });
  }

  // POST, e não DELETE: a senha vai no corpo, que alguns servidores descartam.
  @Post('delete-account')
  @HttpCode(204)
  async deleteAccount(
    @Body({ schema: deleteAccountSchema }) { password }: DeleteAccount,
    @CurrentUser('id') id: number,
  ): Promise<void> {
    await this.countPasswordAttempt(id);
    if (!(await this.users.delete(id, password))) {
      throw new BadRequestException('password: está incorreta');
    }
  }

  /** Quem pegou uma sessão aberta não pode usá-la para adivinhar a senha. */
  private async countPasswordAttempt(id: number): Promise<void> {
    const { isBlocked } = await this.attempts.increment(
      `password:${id}`,
      minutes(15),
      PASSWORD_ATTEMPTS,
      0,
      'password',
    );
    if (isBlocked) throw new ThrottlerException(TOO_MANY_ATTEMPTS);
  }

  /** Cria a sessão; o próprio pacote coloca o cookie na resposta. */
  private async startSession(account: Account): Promise<Account> {
    await this.signInService.signIn(String(account.id), { method: 'password' });
    return account;
  }
}
