import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  days,
  ThrottlerStorage,
  ThrottlerStorageService,
} from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type { LinkDevices } from '../src/links/devices.service.js';
import type { LinkDevice } from '../src/links/link-device.entity.js';
import type { Link } from '../src/links/link.entity.js';
import { LinksService } from '../src/links/links.service.js';
import { cityFile } from './city-file.js';
import { resetApp, signUp, startApp } from './start-app.js';

describe('Aparelhos (e2e)', () => {
  const DEVICE = '__Host-device=0b8f5d0e-6a3c-4f0b-9a51-3f1f6f0c9d11';
  let app: NestExpressApplication;
  let ana: ReturnType<typeof request.agent>;
  let link: Link;
  let userAgent: string;
  let folder: string;

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'cidades-'));
    const path = join(folder, 'cidades.mmdb');
    await writeFile(
      path,
      cityFile('198.51.100.0/24', {
        city: { names: { en: 'Recife' } },
        subdivisions: [{ names: { en: 'Pernambuco' } }],
        location: { latitude: -8.05, longitude: -34.9 },
      }),
    );
    app = await startApp({ GEOIP_DB: path });
  });

  beforeEach(async () => {
    await resetApp(app);
    ana = await signIn('ana@exemplo.com');
    link = await createLink('https://nestjs.com');
    userAgent = 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0';
  });

  afterAll(async () => {
    await app.close();
    await rm(folder, { recursive: true });
  });

  const query = <T = unknown>(sql: string, values?: unknown[]): Promise<T[]> =>
    app.get(DataSource).query(sql, values);

  const signIn = async (email: string) => {
    const cookie = await signUp(app, email);
    expect(cookie).not.toBe('');
    return request.agent(app.getHttpServer()).set('Cookie', cookie);
  };

  const createLink = async (url: string): Promise<Link> => {
    const { body } = await ana.post('/links').send({ url }).expect(201);
    return body as Link;
  };

  const open = (code = link.code, cookie = '', ip = '203.0.113.1') =>
    request(app.getHttpServer())
      .get(`/${code}`)
      .set('User-Agent', userAgent)
      .set('Cookie', cookie)
      .set('X-Forwarded-For', ip);

  const savedDevices = () =>
    query<LinkDevice>('SELECT * FROM link_devices ORDER BY id');

  describe('registro', () => {
    it('o primeiro clique cria o aparelho e grava o cookie', async () => {
      const response = await open().expect(302);

      const [cookie] = response.get('Set-Cookie') ?? [];
      expect(cookie).toMatch(
        /^__Host-device=[0-9a-f-]{36}; Max-Age=2592000; Path=\/; Expires=[^;]+; HttpOnly; Secure; SameSite=Lax$/,
      );
      expect(await savedDevices()).toEqual([
        expect.objectContaining({
          linkId: link.id,
          deviceId: /=([^;]+)/.exec(cookie)?.[1],
          ip: '203.0.113.1',
          deviceType: 'desktop',
          deviceModel: null,
          os: 'Linux',
          browser: 'Firefox 140',
          city: null,
          state: null,
          latitude: null,
          longitude: null,
          clicks: 1,
        }),
      ]);
    });

    it('os próximos cliques só atualizam a linha, e renovam o cookie', async () => {
      await open(link.code, DEVICE).expect(302);
      const [first] = await savedDevices();
      userAgent = 'Mozilla/5.0 (Linux; Android 14; SM-S918B) Firefox/141.0';

      const response = await open(link.code, DEVICE, '198.51.100.7').expect(
        302,
      );

      expect(response.get('Set-Cookie')?.[0]).toContain(`${DEVICE}; Max-Age`);
      const [device, ...others] = await savedDevices();
      expect(others).toEqual([]);
      expect(device).toMatchObject({
        id: first.id,
        ip: '198.51.100.7',
        deviceType: 'mobile',
        deviceModel: 'Samsung SM-S918B',
        os: 'Android 14',
        browser: 'Firefox 141',
        city: 'Recife',
        state: 'Pernambuco',
        latitude: -8.05,
        longitude: -34.9,
        clicks: 2,
        firstSeenAt: first.firstSeenAt,
      });
      expect(device.lastSeenAt.getTime()).toBeGreaterThan(
        first.lastSeenAt.getTime(),
      );
    });

    it('acessos simultâneos do mesmo aparelho somam em uma linha só', async () => {
      await Promise.all(
        Array.from({ length: 30 }, () => open(link.code, DEVICE).expect(302)),
      );

      expect(await savedDevices()).toEqual([
        expect.objectContaining({ clicks: 30 }),
      ]);
      expect(await query('SELECT id FROM clicks')).toHaveLength(30);
    });

    it('o mesmo aparelho tem uma linha em cada link', async () => {
      const other = await createLink('https://nextjs.org');

      await open(link.code, DEVICE).expect(302);
      await open(other.code, DEVICE).expect(302);

      expect((await savedDevices()).map(({ linkId }) => linkId)).toEqual([
        link.id,
        other.id,
      ]);
    });

    it.each([
      '__Host-device=inventado',
      '__Host-device=',
      "__Host-device=0b8f5d0e-6a3c-4f0b-9a51-3f1f6f0c9d11'--",
      'outro__Host-device=0b8f5d0e-6a3c-4f0b-9a51-3f1f6f0c9d11',
    ])('um cookie inválido vira um código novo: %s', async (cookie) => {
      await open(link.code, cookie).expect(302);

      const [{ deviceId }] = await savedDevices();
      expect(deviceId).toMatch(/^[0-9a-f-]{36}$/);
      expect(DEVICE).not.toContain(deviceId);
    });

    it('acha o cookie no meio de outros', async () => {
      await open(link.code, `a=1; ${DEVICE}; b=2`).expect(302);

      expect(DEVICE).toContain((await savedDevices())[0].deviceId);
    });

    it('o que não é um IP fica vazio, sem falhar', async () => {
      await open(link.code, DEVICE, '203.0.113.1:50000').expect(302);

      expect(await savedDevices()).toEqual([
        expect.objectContaining({ ip: null, clicks: 1 }),
      ]);
    });

    it('HEAD, link inexistente e link expirado não registram nem gravam o cookie', async () => {
      const head = await request(app.getHttpServer())
        .head(`/${link.code}`)
        .expect(302);
      const missing = await open('naoexiste').expect(404);
      await query('UPDATE links SET "expiresAt" = now()');
      const expired = await open().expect(410);

      for (const response of [head, missing, expired]) {
        expect(response.get('Set-Cookie')).toBeUndefined();
      }
      expect(await savedDevices()).toEqual([]);
    });

    it.each(['image', 'iframe', 'empty'])(
      'um link embutido em outra página abre sem registrar: %s',
      async (destination) => {
        const response = await open()
          .set('Sec-Fetch-Dest', destination)
          .expect(302);

        expect(response.get('Set-Cookie')).toBeUndefined();
        expect(await savedDevices()).toEqual([]);
        expect(await query('SELECT clicks FROM links')).toEqual([
          { clicks: 0 },
        ]);
      },
    );

    it.each(['prefetch', 'prefetch;prerender', 'prefetch;anonymous-client-ip'])(
      'um link carregado antes do clique abre sem registrar: %s',
      async (purpose) => {
        const response = await open(link.code, DEVICE)
          .set('Sec-Fetch-Dest', 'document')
          .set('Sec-Purpose', purpose)
          .expect(302)
          .expect('Location', 'https://nestjs.com');

        expect(response.get('Set-Cookie')).toBeUndefined();
        expect(await savedDevices()).toEqual([]);
        expect(await query('SELECT id FROM clicks')).toEqual([]);
        expect(await query('SELECT clicks FROM links')).toEqual([
          { clicks: 0 },
        ]);
      },
    );

    it('aberto em um navegador, registra', async () => {
      await open().set('Sec-Fetch-Dest', 'document').expect(302);

      expect(await savedDevices()).toHaveLength(1);
    });

    it('o último acesso nunca volta no tempo', async () => {
      await open(link.code, DEVICE).expect(302);
      await query(
        `UPDATE link_devices SET "lastSeenAt" = now() + interval '1 hour'`,
      );
      const [before] = await savedDevices();

      await open(link.code, DEVICE).expect(302);

      expect(await savedDevices()).toEqual([
        expect.objectContaining({ clicks: 2, lastSeenAt: before.lastSeenAt }),
      ]);
    });

    it('acima do limite por minuto, não registra nem grava o cookie', async () => {
      await Promise.all(
        Array.from({ length: 60 }, () => open(link.code, DEVICE).expect(302)),
      );

      const response = await open().expect(302);

      expect(response.get('Set-Cookie')).toBeUndefined();
      expect(await savedDevices()).toEqual([
        expect.objectContaining({ clicks: 60 }),
      ]);
    });

    describe('limite de aparelhos novos', () => {
      const totalClicks = async () => {
        const [{ clicks }] = await query<Link>(
          'SELECT clicks FROM links WHERE id = $1',
          [link.id],
        );
        return clicks;
      };

      const openMany = (count: number, ip?: string, code = link.code) =>
        Promise.all(
          Array.from({ length: count }, () =>
            open(code, `__Host-device=${randomUUID()}`, ip).expect(302),
          ),
        );

      /** Conta os aparelhos aceitos sem gravar: 200 gravações demorariam. */
      const countOnly = async (openLinks: () => Promise<void>) => {
        let accepted = 0;
        const register = vi
          .spyOn(app.get(LinksService), 'registerClick')
          .mockImplementation(async (_code, _referrer, _visitor, count) => {
            if (await count()) accepted++;
          });
        try {
          await openLinks();
        } finally {
          register.mockRestore();
        }
        return accepted;
      };

      afterEach(() => {
        vi.useRealTimers();
      });

      it('de 25 ao mesmo tempo, entram 20 na lista, e todos os cliques contam', async () => {
        await openMany(25);

        expect(await savedDevices()).toHaveLength(20);
        expect(await totalClicks()).toBe(25);
        expect(await query('SELECT id FROM clicks')).toHaveLength(25);
        expect(await query('SELECT id FROM click_failures')).toEqual([]);
      });

      it('sem cookie também para nos 20, e o link abre', async () => {
        await openMany(20);

        await open().expect(302).expect('Location', 'https://nestjs.com');

        expect(await savedDevices()).toHaveLength(20);
        expect(await totalClicks()).toBe(21);
      });

      it('o que já está na lista continua sendo atualizado, sem gastar o limite', async () => {
        await open(link.code, DEVICE).expect(302);
        await open(link.code, DEVICE).expect(302);
        await openMany(20);

        await open(link.code, DEVICE).expect(302);

        const [first, ...others] = await savedDevices();
        expect(first.clicks).toBe(3);
        expect(others).toHaveLength(19);
      });

      it('vale para cada endereço em cada link, e um bloco IPv6 é um só', async () => {
        const other = await createLink('https://nextjs.org');
        for (let i = 1; i <= 21; i++)
          await open(link.code, '', `2001:db8::${i}`).expect(302);
        expect(await savedDevices()).toHaveLength(20);

        await open(link.code, '', '2001:db8:0:1::1').expect(302);
        await open(other.code, '', '2001:db8::1').expect(302);

        expect(await savedDevices()).toHaveLength(22);
      });

      const newDeviceCounts = () =>
        [
          ...app.get<ThrottlerStorageService>(ThrottlerStorage).storage.keys(),
        ].filter((key) => key.startsWith('new-device:'));

      it('um bloco IPv6 /48 inteiro acrescenta 200 a cada link', async () => {
        const other = await createLink('https://nextjs.org');
        const accepted = await countOnly(async () => {
          for (let i = 0; i < 10; i++) await openMany(20, `2001:db8:0:${i}::1`);
        });
        expect(accepted).toBe(200);
        // Recusado, um endereço novo não pode ocupar a memória por 24 horas.
        const before = newDeviceCounts();

        await open(link.code, '', '2001:db8:0:ffff::1').expect(302);

        expect(await savedDevices()).toHaveLength(0);
        expect(newDeviceCounts()).toEqual(before);
        await open(other.code, '', '2001:db8:0:ffff::1').expect(302);
        await open(link.code, '', '2001:db8:1::1').expect(302);
        expect(await savedDevices()).toHaveLength(2);
      });

      it('um bloco IPv6 /48 inteiro acrescenta 2.000, somando os links', async () => {
        const other = await createLink('https://nextjs.org');
        // Direto na contagem, porque 1.999 acessos demorariam.
        const counter = app.get<ThrottlerStorageService>(ThrottlerStorage);
        for (let i = 0; i < 1999; i++)
          await counter.increment(
            'new-device:2001:db8::/48',
            days(1),
            2000,
            0,
            'click',
          );
        await open(link.code, '', '2001:db8::1').expect(302);
        expect(await savedDevices()).toHaveLength(1);
        const before = newDeviceCounts();

        await open(other.code, '', '2001:db8:0:ffff::1').expect(302);

        expect(await savedDevices()).toHaveLength(1);
        expect(newDeviceCounts()).toEqual(before);
        await open(other.code, '', '2001:db8:1::1').expect(302);
        expect(await savedDevices()).toHaveLength(2);
      });

      it('quem passa do próprio limite não gasta o do bloco /48', async () => {
        const accepted = await countOnly(async () => {
          for (let i = 0; i < 4; i++) await openMany(51, `2001:db8:0:${i}::1`);
        });
        expect(accepted).toBe(80); // De 204 tentativas.

        await open(link.code, '', '2001:db8:0:4::1').expect(302);

        expect(await savedDevices()).toHaveLength(1);
      });

      it('com 10.000 cliques gravados em 24 horas, só atualiza os que já estão', async () => {
        await open(link.code, DEVICE).expect(302);
        await query(
          'INSERT INTO clicks ("linkId") SELECT $1 FROM generate_series(1, 9999)',
          [link.id],
        );

        await open(link.code, DEVICE).expect(302);
        await open().expect(302);

        expect(await savedDevices()).toEqual([
          expect.objectContaining({ clicks: 2 }),
        ]);
        expect(await totalClicks()).toBe(3);
      });

      it('com 50.000 cliques gravados na conta em 24 horas, nenhum novo entra', async () => {
        const other = await createLink('https://nextjs.org');
        await query(
          'INSERT INTO clicks ("linkId") SELECT $1 FROM generate_series(1, 50000)',
          [other.id],
        );

        await open().expect(302);

        expect(await savedDevices()).toEqual([]);
      }, 20_000); // Grava 50 mil linhas.

      it('24 horas depois, o endereço pode acrescentar de novo', async () => {
        await openMany(20);

        const now = Date.now();
        vi.useFakeTimers({ toFake: ['Date'], now: now + 23 * 60 * 60_000 });
        await open(link.code, DEVICE).expect(302);
        expect(await savedDevices()).toHaveLength(20);
        vi.setSystemTime(now + 24 * 60 * 60_000);
        await open(link.code, DEVICE).expect(302);

        expect(await savedDevices()).toHaveLength(21);
      });
    });

    it('se o aparelho não puder ser gravado, o clique também não conta', async () => {
      await query('ALTER TABLE link_devices RENAME TO fora');
      try {
        await open().expect(302).expect('Location', 'https://nestjs.com');
      } finally {
        await query('ALTER TABLE fora RENAME TO link_devices');
      }

      expect(await query('SELECT clicks FROM links')).toEqual([{ clicks: 0 }]);
      expect(await query('SELECT id FROM clicks')).toEqual([]);
      expect(await query('SELECT "errorCode" FROM click_failures')).toEqual([
        { errorCode: '42P01' },
      ]);
    });

    it('excluir o link apaga os aparelhos só dele', async () => {
      const other = await createLink('https://nextjs.org');
      await open(link.code, DEVICE).expect(302);
      await open(other.code, DEVICE).expect(302);

      await ana.delete(`/links/${link.id}`).expect(204);

      expect(await savedDevices()).toEqual([
        expect.objectContaining({ linkId: other.id }),
      ]);
    });

    it('ao iniciar, a API apaga os que estão há mais de 30 dias sem acesso', async () => {
      await open(link.code, DEVICE).expect(302);
      await open().expect(302);
      await query(
        `UPDATE link_devices SET "firstSeenAt" = now() - interval '90 days',
           "lastSeenAt" = now() - CASE WHEN "deviceId" = $1
             THEN interval '29 days 23 hours' ELSE interval '30 days 1 hour' END`,
        [DEVICE.split('=')[1]],
      );

      const other = await startApp();
      await expect.poll(savedDevices).toHaveLength(1);
      await other.close();

      expect(DEVICE).toContain((await savedDevices())[0].deviceId);
    });
  });

  describe('GET /links/:id/devices', () => {
    it('sem aparelhos, devolve a lista vazia e os dados do link', async () => {
      const { body } = await ana.get(`/links/${link.id}/devices`).expect(200);

      expect(body).toEqual({
        code: link.code,
        url: 'https://nestjs.com',
        total: 0,
        deviceCount: 0,
        devices: [],
        nextCursor: null,
      });
    });

    it('devolve os dados de cada aparelho, sem o código do cookie', async () => {
      await open(link.code, DEVICE, '198.51.100.7').expect(302);
      await open(link.code, DEVICE, '198.51.100.7').expect(302);

      const { body } = await ana.get(`/links/${link.id}/devices`).expect(200);

      expect(body).toEqual({
        code: link.code,
        url: 'https://nestjs.com',
        total: 2,
        deviceCount: 1,
        devices: [
          {
            id: expect.any(Number),
            ip: '198.51.100.7',
            deviceType: 'desktop',
            deviceModel: null,
            os: 'Linux',
            browser: 'Firefox 140',
            city: 'Recife',
            state: 'Pernambuco',
            latitude: -8.05,
            longitude: -34.9,
            clicks: 2,
            firstSeenAt: expect.any(String),
            lastSeenAt: expect.any(String),
          },
        ],
        nextCursor: null,
      });
    });

    it('conta todos, mas devolve só os 100 vistos por último', async () => {
      await query(
        `INSERT INTO link_devices ("linkId", "deviceId", clicks, "lastSeenAt")
         SELECT $1, gen_random_uuid(), n, now() - n * interval '1 minute'
         FROM generate_series(1, 101) AS n ORDER BY random()`,
        [link.id],
      );

      const { body } = await ana.get(`/links/${link.id}/devices`).expect(200);

      const { deviceCount, devices } = body as LinkDevices;
      expect(deviceCount).toBe(101);
      expect(devices.map(({ clicks }) => clicks)).toEqual(
        Array.from({ length: 100 }, (_, index) => index + 1),
      );
    });

    describe('páginas', () => {
      const page = async (after?: string) => {
        const { body } = await ana
          .get(`/links/${link.id}/devices`)
          .query({ after })
          .expect(200);
        return body as LinkDevices;
      };

      it('passa por todos, 100 por vez, sem repetir nem pular', async () => {
        // Grupos de 3 no mesmo microssegundo, a 1 microssegundo do próximo: a data
        // com milissegundos da resposta não bastaria para separá-los.
        await query(
          `INSERT INTO link_devices ("linkId", "deviceId", clicks, "lastSeenAt")
           SELECT $1, gen_random_uuid(), n,
             now() - (n / 3) * interval '1 microsecond'
           FROM generate_series(1, 250) AS n ORDER BY random()`,
          [link.id],
        );

        const first = await page();
        const second = await page(first.nextCursor!);
        const third = await page(second.nextCursor!);

        const pages = [first, second, third];
        expect(pages.map(({ devices }) => devices.length)).toEqual([
          100, 100, 50,
        ]);
        expect(pages.map(({ deviceCount }) => deviceCount)).toEqual([
          250, 250, 250,
        ]);
        expect(third.nextCursor).toBeNull();
        const saved = await query<LinkDevice>(
          'SELECT id FROM link_devices ORDER BY "lastSeenAt" DESC, id DESC',
        );
        expect(
          pages.flatMap(({ devices }) => devices.map(({ id }) => id)),
        ).toEqual(saved.map(({ id }) => id));
      });

      it('com 100 exatos, não há outra página', async () => {
        await query(
          `INSERT INTO link_devices ("linkId", "deviceId")
           SELECT $1, gen_random_uuid() FROM generate_series(1, 100)`,
          [link.id],
        );

        const { devices, nextCursor } = await page();

        expect(devices).toHaveLength(100);
        expect(nextCursor).toBeNull();
      });

      it('um aparelho visto de novo no meio do caminho não volta a aparecer', async () => {
        await query(
          `INSERT INTO link_devices ("linkId", "deviceId", clicks, "lastSeenAt")
           SELECT $1, gen_random_uuid(), n, now() - n * interval '1 minute'
           FROM generate_series(1, 102) AS n`,
          [link.id],
        );
        const { nextCursor } = await page();
        await query(
          'UPDATE link_devices SET "lastSeenAt" = now() WHERE clicks = 100',
        );

        const { devices } = await page(nextCursor!);

        expect(devices.map(({ clicks }) => clicks)).toEqual([101, 102]);
      });

      it.each([
        '',
        'abc',
        '1',
        '1_',
        '1_1_1',
        '-1_1',
        '1_1;--',
        '1.5_1',
        '99999999999999999_1',
        '1_99999999999',
      ])('recusa com 400 a página "%s"', async (after) => {
        await ana.get(`/links/${link.id}/devices`).query({ after }).expect(400);
      });

      it('o maior valor aceito não falha no banco', async () => {
        const { devices } = await page('9999999999999999_9999999999');

        expect(devices).toEqual([]);
      });

      it('a página do link de outra pessoa dá 404', async () => {
        const ze = await signIn('ze@exemplo.com');

        await ze.get(`/links/${link.id}/devices?after=1_1`).expect(404);
      });
    });

    it('não mistura os aparelhos de outro link', async () => {
      const other = await createLink('https://nextjs.org');
      await open(other.code, DEVICE).expect(302);

      const { body } = await ana.get(`/links/${link.id}/devices`).expect(200);

      expect(body).toMatchObject({ deviceCount: 0, devices: [] });
    });

    it.each(['abc', '0', '1.5', '2147483648'])(
      'recusa com 400 o id %s',
      async (id) => {
        await ana.get(`/links/${id}/devices`).expect(400);
      },
    );

    it('o link de outra pessoa dá o mesmo 404 de um que não existe', async () => {
      await open(link.code, DEVICE).expect(302);
      const ze = await signIn('ze@exemplo.com');

      const other = await ze.get(`/links/${link.id}/devices`).expect(404);
      const missing = await ze.get('/links/2147483647/devices').expect(404);

      expect(other.body).toEqual(missing.body);
    });

    it('sem login responde 401', async () => {
      await request(app.getHttpServer())
        .get(`/links/${link.id}/devices`)
        .set('Cookie', DEVICE)
        .expect(401);
    });
  });
});
