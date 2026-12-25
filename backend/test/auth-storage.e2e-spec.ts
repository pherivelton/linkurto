import { AuthenticationStorage, PasswordHasher } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { DataSource } from 'typeorm';
import { Session } from '../src/auth/session.entity.js';
import { TypeOrmSessionStore } from '../src/auth/session.store.js';
import { User } from '../src/auth/user.entity.js';
import { UsersService } from '../src/auth/users.service.js';
import { migrations } from '../src/database/migrations/index.js';

describe('Contas e sessões no banco (e2e)', () => {
  const dataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    entities: [User, Session],
    migrations,
    migrationsRun: true,
  });

  beforeAll(async () => {
    await dataSource.initialize();
  });

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE users, sessions, links, clicks, link_devices',
    );
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  describe('contrato de sessões do @nestjs/authentication', () => {
    const cases = authenticationStoreContract(
      () => ({
        sessions: new TypeOrmSessionStore(
          dataSource.getRepository(Session),
          new AuthenticationStorage(),
        ),
      }),
      { contracts: ['sessions'], concurrent: true },
    );

    it.each(cases)('$name', (contract) => contract.run());
  });

  describe('contas', () => {
    const users = () =>
      new UsersService(
        dataSource.getRepository(User),
        new PasswordHasher({ logN: 10 }),
      );

    it('guarda só o hash da senha', async () => {
      const user = await users().register('ana@exemplo.com', 'senha-da-ana');

      expect(user).toEqual({
        id: expect.any(Number),
        email: 'ana@exemplo.com',
      });
      const [row] = await dataSource.query<object[]>('SELECT * FROM users');
      expect(row).toMatchObject({ passwordHash: expect.any(String) });
      expect(JSON.stringify(row)).not.toContain('senha-da-ana');
    });

    it('cadastros simultâneos com o mesmo e-mail criam uma conta só', async () => {
      const results = await Promise.allSettled(
        ['ana@exemplo.com', 'ANA@exemplo.com', 'Ana@Exemplo.com'].map((email) =>
          users().register(email, 'senha-da-ana'),
        ),
      );

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      for (const result of results) {
        if (result.status === 'rejected') {
          expect(result.reason).toMatchObject({ status: 409 });
        }
      }
      expect(await dataSource.getRepository(User).count()).toBe(1);
    });

    it('reconhece só a senha certa', async () => {
      const { id } = await users().register('ana@exemplo.com', 'senha-da-ana');

      const verify = (email: string, password: string) =>
        users().verify(email, password);
      expect(await verify('Ana@exemplo.com', 'senha-da-ana')).toEqual({
        id,
        email: 'ana@exemplo.com',
      });
      expect(await verify('ana@exemplo.com', 'senha-errada')).toBeNull();
      expect(await verify('ze@exemplo.com', 'senha-da-ana')).toBeNull();
    });
  });
});
