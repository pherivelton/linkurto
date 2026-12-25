import { PasswordHasher } from '@nestjs/authentication';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../common/is-unique-violation.js';
import { User } from './user.entity.js';

/** O que o resto do sistema vê de uma conta: nunca a senha. */
export type Account = Pick<User, 'id' | 'email'>;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(rawEmail: string, password: string): Promise<Account> {
    const email = rawEmail.toLowerCase();
    const passwordHash = await this.passwordHasher.hash(password);
    try {
      const { id } = await this.users.save(
        this.users.create({ email, passwordHash }),
      );
      return { id, email };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Já existe uma conta com este e-mail');
      }
      throw withoutParameters(error);
    }
  }

  /** A conta, ou null se o e-mail não existir ou a senha estiver errada. */
  async verify(rawEmail: string, password: string): Promise<Account | null> {
    const user = await this.users.findOne({
      where: { email: rawEmail.toLowerCase() },
      select: { id: true, email: true, passwordHash: true },
    });
    // Sem conta, confere um hash falso: responder mais rápido revelaria quais
    // e-mails existem.
    const valid = await this.passwordHasher.verify(
      password,
      user?.passwordHash,
    );
    return user && valid ? { id: user.id, email: user.email } : null;
  }

  /**
   * Devolve false se a senha atual estiver errada. Conferir uma senha demora, e
   * outra troca pode terminar no meio: por isso o UPDATE também a confere.
   */
  async changePassword(
    id: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const user = await this.users.findOne({
      where: { id },
      select: { id: true, passwordHash: true },
    });
    const valid = await this.passwordHasher.verify(
      currentPassword,
      user?.passwordHash,
    );
    if (!user || !valid) return false;
    const passwordHash = await this.passwordHasher.hash(newPassword);
    try {
      const { affected } = await this.users.update(
        { id, passwordHash: user.passwordHash },
        { passwordHash },
      );
      return Boolean(affected);
    } catch (error) {
      throw withoutParameters(error);
    }
  }

  findById(id: number): Promise<Account | null> {
    return this.users.findOne({
      where: { id },
      select: { id: true, email: true },
    });
  }
}

/** O log mostra os parâmetros da consulta, e um deles é o hash da senha. */
function withoutParameters(error: unknown): Error {
  return Object.assign(error as Error, { parameters: [] });
}
