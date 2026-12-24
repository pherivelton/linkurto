import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, LessThanOrEqual, Repository } from 'typeorm';
import { Session } from './session.entity.js';

/** Guarda as sessões no PostgreSQL, para sobreviverem ao reinício do backend. */
@Injectable()
export class TypeOrmSessionStore implements SessionStore {
  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const session = await this.sessions.findOneBy({ id });
    return session ? toRecord(session) : undefined;
  }

  /** Aproveita para apagar as sessões vencidas, que não servem mais. */
  async createSession({ mfa, metadata, ...record }: SessionRecord) {
    await this.sessions.insert({
      ...record,
      mfa: mfa ?? null,
      metadata: metadata ?? null,
    });
    await this.sessions.delete({
      expiresAt: LessThanOrEqual(record.createdAt),
    });
  }

  // Um UPDATE só, com condição: ler e depois salvar poderia recriar uma sessão
  // que acabou de ser encerrada.
  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.sessions.update(
      { id, lastActiveAt: LessThan(lastActiveAt) },
      { lastActiveAt },
    );
  }

  async deleteSession(id: string): Promise<boolean> {
    const { affected } = await this.sessions.delete({ id });
    return Boolean(affected);
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    return (await this.sessions.findBy({ userId })).map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.sessions.delete({ userId });
  }
}

/** O pacote espera campos ausentes, e não nulos. */
function toRecord({ mfa, metadata, ...session }: Session): SessionRecord {
  return {
    ...session,
    ...(mfa && { mfa }),
    ...(metadata && { metadata: { ...metadata } }),
  };
}
