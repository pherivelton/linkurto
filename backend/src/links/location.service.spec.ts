import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cityFile } from '../../test/city-file.js';
import { LocationService } from './location.service.js';

const NOWHERE = { city: null, state: null, latitude: null, longitude: null };
const RECIFE = {
  city: { names: { en: 'Recife' } },
  subdivisions: [{ names: { en: 'Pernambuco' } }],
  location: { latitude: -8.05, longitude: -34.9 },
};

describe('LocationService', () => {
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'cidades-'));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(folder, { recursive: true });
  });

  const start = async (content?: Buffer) => {
    const path = join(folder, 'cidades.mmdb');
    if (content) await writeFile(path, content);
    const service = new LocationService(new ConfigService({ GEOIP_DB: path }));
    await service.onModuleInit();
    return service;
  };

  it('acha a cidade, o estado e a posição de um IP público', async () => {
    const service = await start(cityFile('203.0.113.0/24', RECIFE));

    expect(service.find('203.0.113.9')).toEqual({
      city: 'Recife',
      state: 'Pernambuco',
      latitude: -8.05,
      longitude: -34.9,
    });
  });

  it.each(['198.51.100.1', '127.0.0.1', '192.168.0.10', '::1', null])(
    'o que não está no arquivo fica vazio: %s',
    async (ip) => {
      const service = await start(cityFile('203.0.113.0/24', RECIFE));

      expect(service.find(ip)).toEqual(NOWHERE);
    },
  );

  it('uma rede sem cidade nem posição fica vazia', async () => {
    const service = await start(cityFile('203.0.113.0/24', { country: {} }));

    expect(service.find('203.0.113.9')).toEqual(NOWHERE);
  });

  it('corta os nomes no tamanho da coluna', async () => {
    const names = { en: 'a'.repeat(150) };
    const service = await start(
      cityFile('203.0.113.0/24', {
        city: { names },
        subdivisions: [{ names }],
      }),
    );

    const { city, state } = service.find('203.0.113.9');
    expect(city).toHaveLength(100);
    expect(state).toHaveLength(100);
  });

  it('sem GEOIP_DB, fica vazio', async () => {
    const service = new LocationService(new ConfigService({ GEOIP_DB: '' }));
    await service.onModuleInit();

    expect(service.find('203.0.113.9')).toEqual(NOWHERE);
  });

  it.each([
    ['ausente', undefined],
    ['que não é de cidades', Buffer.from('qualquer coisa')],
  ])('com um arquivo %s, avisa no log e fica vazio', async (_, content) => {
    const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();

    const service = await start(content);

    expect(log).toHaveBeenCalledOnce();
    expect(service.find('203.0.113.9')).toEqual(NOWHERE);
  });

  it('com um arquivo estragado no meio, fica vazio', async () => {
    const content = cityFile('203.0.113.0/24', RECIFE);
    // Troca os dados, depois da árvore, por um tipo que não existe.
    content.fill(0xff, 120 * 6 + 16, 120 * 6 + 60);

    const service = await start(content);

    expect(service.find('203.0.113.9')).toEqual(NOWHERE);
  });
});
