import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { DevicesService } from './devices.service.js';
import { Link } from './link.entity.js';
import { LinksService } from './links.service.js';

const url = 'https://nestjs.com';
const duplicatedCode = new QueryFailedError(
  'INSERT',
  [],
  Object.assign(new Error('duplicate key'), { code: '23505' }),
);

describe('LinksService', () => {
  const manager = {
    transaction: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    existsBy: vi.fn(),
  };
  const repository = { manager, countBy: vi.fn(), existsBy: vi.fn() };
  const countCustomCode = vi.fn();
  let service: LinksService;

  beforeEach(async () => {
    vi.resetAllMocks();
    manager.transaction.mockImplementation((run: (m: object) => unknown) =>
      run(manager),
    );
    manager.create.mockImplementation(
      (_: unknown, link: Partial<Link>) => link,
    );
    manager.save.mockImplementation((link: Link) => Promise.resolve(link));
    manager.existsBy.mockResolvedValue(false);
    repository.countBy.mockResolvedValue(0);
    const moduleRef = await Test.createTestingModule({
      providers: [
        LinksService,
        { provide: DevicesService, useValue: {} },
        {
          provide: ConfigService,
          useValue: new ConfigService({ RETIRED_CODES_KEY: 'k'.repeat(32) }),
        },
        { provide: getRepositoryToken(Link), useValue: repository },
      ],
    }).compile();
    service = moduleRef.get(LinksService);
  });

  const drawnCodes = () =>
    manager.create.mock.calls.map(([, link]) => (link as Link).code);

  it('sorteia outro código quando o primeiro já existe', async () => {
    manager.save.mockRejectedValueOnce(duplicatedCode);

    const link = await service.create({ url }, 1, countCustomCode);

    const codes = drawnCodes();
    expect(codes).toHaveLength(2);
    expect(codes[0]).not.toBe(codes[1]);
    expect(link).toEqual({ url, code: codes[1], expiresAt: null });
  });

  it('sorteia outro código quando o primeiro é de um link excluído', async () => {
    manager.existsBy.mockResolvedValueOnce(true);

    const link = await service.create({ url }, 1, countCustomCode);

    const codes = drawnCodes();
    expect(codes).toHaveLength(2);
    expect(codes[0]).not.toBe(codes[1]);
    expect(link).toEqual({ url, code: codes[1], expiresAt: null });
  });

  it('desiste depois de 5 códigos repetidos', async () => {
    manager.save.mockRejectedValue(duplicatedCode);

    await expect(service.create({ url }, 1, countCustomCode)).rejects.toBe(
      duplicatedCode,
    );
    expect(manager.save).toHaveBeenCalledTimes(5);
  });

  it('não troca por outro um código escolhido que já existe', async () => {
    manager.save.mockRejectedValue(duplicatedCode);

    await expect(
      service.create({ url, code: 'promo' }, 1, countCustomCode),
    ).rejects.toThrow(
      new ConflictException('code: já está em uso ou já foi usado'),
    );
    expect(manager.save).toHaveBeenCalledTimes(1);
  });

  it('não tenta de novo quando o erro é outro', async () => {
    const error = new Error('banco fora do ar');
    manager.save.mockRejectedValue(error);

    await expect(service.create({ url }, 1, countCustomCode)).rejects.toBe(
      error,
    );
    expect(manager.save).toHaveBeenCalledTimes(1);
  });

  it('responde 404 ao excluir um link que não existe', async () => {
    manager.transaction.mockResolvedValue(false);
    repository.existsBy.mockResolvedValue(false);

    await expect(service.remove(1, 1)).rejects.toThrow(NotFoundException);
  });
});
