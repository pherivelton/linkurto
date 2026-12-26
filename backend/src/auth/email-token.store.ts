import {
  AuthenticationStorage,
  type EmailTokenRecord,
  type EmailTokenStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { EmailToken } from './email-token.entity.js';

type Purpose = EmailTokenRecord['purpose'];

/** Guarda no PostgreSQL os links enviados por e-mail. */
@Injectable()
export class TypeOrmEmailTokenStore implements EmailTokenStore {
  constructor(
    @InjectRepository(EmailToken)
    private readonly tokens: Repository<EmailToken>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  /** Aproveita para apagar os links vencidos, que não servem mais. */
  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.tokens.insert({ ...record, userId: Number(record.userId) });
    await this.tokens.delete({ expiresAt: LessThanOrEqual(record.createdAt) });
  }

  // Um DELETE só: ler e depois apagar deixaria dois pedidos usarem o mesmo link.
  async consumeEmailToken(
    id: string,
    purpose: Purpose,
  ): Promise<EmailTokenRecord | undefined> {
    const { raw } = await this.tokens
      .createQueryBuilder()
      .delete()
      .where({ id, purpose })
      .returning('*')
      .execute();
    const [token] = raw as EmailToken[];
    if (!token) return undefined;
    const { fingerprint, userId, ...record } = token;
    return {
      ...record,
      userId: String(userId),
      // O pacote espera o campo ausente, e não nulo.
      ...(fingerprint && { fingerprint }),
    };
  }

  async deleteUserEmailTokens(userId: string, purpose: Purpose): Promise<void> {
    await this.tokens.delete({ userId: Number(userId), purpose });
  }
}
