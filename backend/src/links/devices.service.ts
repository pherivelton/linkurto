import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
import { describeUserAgent } from './describe-user-agent.js';
import type { LinkDevice } from './link-device.entity.js';
import { Link } from './link.entity.js';
import { linkNotFound } from './link-not-found.js';
import { LocationService } from './location.service.js';

/** O que chega com o clique. */
export type Visitor = Pick<LinkDevice, 'deviceId' | 'ip'> & {
  userAgent: string | undefined;
};

// Trocados a cada clique pelos do último acesso.
const DETAILS = [
  'ip',
  'deviceType',
  'deviceModel',
  'os',
  'browser',
  'city',
  'state',
  'latitude',
  'longitude',
] as const satisfies (keyof LinkDevice)[];
const COLUMNS = DETAILS.map((name) => `"${name}"`);

type Device = Pick<LinkDevice, 'deviceId' | (typeof DETAILS)[number]>;

export type LinkDevices = {
  code: string;
  url: string;
  /** Todos os cliques do link, mesmo os de aparelhos que já foram apagados. */
  total: number;
  deviceCount: number;
  /** Os 100 vistos por último, do mais recente para o mais antigo. */
  devices: Omit<LinkDevice, 'linkId' | 'link' | 'deviceId'>[];
};

@Injectable()
export class DevicesService {
  constructor(
    @InjectRepository(Link) private readonly links: Repository<Link>,
    private readonly locations: LocationService,
  ) {}

  /** O que dá para saber do aparelho a partir do clique. */
  describe({ userAgent, ...visitor }: Visitor): Device {
    return {
      ...visitor,
      ...describeUserAgent(userAgent),
      ...this.locations.find(visitor.ip),
    };
  }

  /**
   * Cria a linha do aparelho no primeiro clique e a atualiza nos próximos. É o
   * banco que garante uma só, mesmo com cliques simultâneos.
   */
  async save(
    manager: EntityManager,
    linkId: number,
    device: Device,
  ): Promise<void> {
    await manager.query(
      `INSERT INTO link_devices ("linkId", "deviceId", ${COLUMNS.join()})
       VALUES ($1, $2, ${COLUMNS.map((_, index) => `$${index + 3}`).join()})
       ON CONFLICT ("linkId", "deviceId") DO UPDATE SET
         ${COLUMNS.map((column) => `${column} = EXCLUDED.${column}`).join()},
         clicks = link_devices.clicks + 1,
         "lastSeenAt" = GREATEST(link_devices."lastSeenAt", now())`,
      [linkId, device.deviceId, ...DETAILS.map((name) => device[name])],
    );
  }

  /** O link de outra pessoa dá o mesmo 404 de um que não existe. */
  async list(id: number, userId: number): Promise<LinkDevices> {
    const [link] = await this.links.query<Omit<LinkDevices, 'devices'>[]>(
      `SELECT code, url, clicks AS total,
         (SELECT count(*) FROM link_devices WHERE "linkId" = links.id)::int AS "deviceCount"
       FROM links WHERE id = $1 AND "userId" = $2`,
      [id, userId],
    );
    if (!link) throw linkNotFound();

    // Colunas escolhidas uma a uma: o código do cookie não pode sair daqui.
    const devices = await this.links.query<LinkDevices['devices']>(
      `SELECT id, ${COLUMNS.join()}, clicks, "firstSeenAt", "lastSeenAt"
       FROM link_devices WHERE "linkId" = $1
       ORDER BY "lastSeenAt" DESC, id DESC LIMIT 100`,
      [id],
    );
    return { ...link, devices };
  }
}
