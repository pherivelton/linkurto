import { PasswordHasher } from '@nestjs/authentication';
import { inspect } from 'node:util';
import { QueryFailedError, type Repository } from 'typeorm';
import type { User } from './user.entity.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('se o banco falhar no cadastro, o erro não leva o hash da senha para o log', async () => {
    let passwordHash = '';
    const repository = {
      create: (user: User) => user,
      save: (user: User) => {
        passwordHash = user.passwordHash;
        const parameters = [user.email, user.passwordHash];
        throw new QueryFailedError('INSERT', parameters, new Error('caiu'));
      },
    };
    const users = new UsersService(
      repository as unknown as Repository<User>,
      new PasswordHasher({ logN: 10 }),
    );

    const error: unknown = await users
      .register('ana@exemplo.com', 'senha-da-ana')
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(QueryFailedError);
    expect(passwordHash).not.toBe('');
    // inspect é o que o log do Nest mostra.
    expect(inspect(error)).not.toContain(passwordHash);
  });
});
