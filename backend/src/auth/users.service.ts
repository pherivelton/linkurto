import { PasswordHasher } from '@nestjs/authentication';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../common/constraint-violation.js';
import { Link } from '../links/link.entity.js';
import { Session } from './session.entity.js';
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

  /** Só para o login: o hash não pode ir para uma resposta nem para o log. */
  findWithHash(rawEmail: string): Promise<User | null> {
    return this.users.findOne({
      where: { email: rawEmail.toLowerCase() },
      select: { id: true, email: true, passwordHash: true },
    });
  }

  /** A conta, ou null se o e-mail não existir ou a senha estiver errada. */
  async verify(rawEmail: string, password: string): Promise<Account | null> {
    const user = await this.findWithHash(rawEmail);
    // Sem conta, confere um hash falso: responder mais rápido revelaria quais
    // e-mails existem.
    const valid = await this.passwordHasher.verify(
      password,
      user?.passwordHash,
    );
    return user && valid ? { id: user.id, email: user.email } : null;
  }

  /**
   * Troca a senha e encerra todas as sessões, ou não faz nada dos dois.
   * Devolve false se a senha atual estiver errada. Conferir uma senha demora, e
   * outra troca pode terminar no meio: por isso o UPDATE também a confere.
   */
  async changePassword(
    id: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const verifiedHash = await this.verifiedHash(id, currentPassword);
    if (!verifiedHash) return false;
    const passwordHash = await this.passwordHasher.hash(newPassword);
    return this.replaceHash(id, verifiedHash, passwordHash);
  }

  /** Só troca se o hash do banco ainda for o esperado. Encerra as sessões. */
  async replaceHash(
    id: number,
    expectedHash: string,
    passwordHash: string,
  ): Promise<boolean> {
    try {
      return await this.users.manager.transaction(async (manager) => {
        const { affected } = await manager.update(
          User,
          { id, passwordHash: expectedHash },
          { passwordHash },
        );
        if (!affected) return false;
        await manager.delete(Session, { userId: String(id) });
        return true;
      });
    } catch (error) {
      throw withoutParameters(error);
    }
  }

  /** Apaga a conta e tudo o que é dela. Devolve false se a senha estiver errada. */
  async delete(id: number, password: string): Promise<boolean> {
    const passwordHash = await this.verifiedHash(id, password);
    if (!passwordHash) return false;
    return this.users.manager.transaction(async (manager) => {
      // Trava a conta: um link criado agora espera e depois falha, em vez de
      // sobrar sem dono. A senha pode ter mudado enquanto era conferida.
      const user = await manager.findOne(User, {
        where: { id },
        select: { id: true, passwordHash: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (user?.passwordHash !== passwordHash) return false;
      await manager.delete(Session, { userId: String(id) });
      // As falhas guardam o código do link, que a pessoa pode ter escolhido.
      await manager.query(
        `DELETE FROM click_failures WHERE "linkCode" IN
          (SELECT code FROM links WHERE "userId" = $1)`,
        [id],
      );
      await manager.delete(Link, { userId: id }); // leva os cliques e aparelhos
      await manager.delete(User, { id });
      return true;
    });
  }

  /** O hash que está no banco, se a senha for a dele. */
  private async verifiedHash(
    id: number,
    password: string,
  ): Promise<string | null> {
    const user = await this.users.findOne({
      where: { id },
      select: { id: true, passwordHash: true },
    });
    const valid = await this.passwordHasher.verify(
      password,
      user?.passwordHash,
    );
    return user && valid ? user.passwordHash : null;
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
