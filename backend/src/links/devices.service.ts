import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { describeUserAgent } from './describe-user-agent.js';
import type { LinkDevice } from './link-device.entity.js';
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

@Injectable()
export class DevicesService {
  constructor(private readonly locations: LocationService) {}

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
         "lastSeenAt" = now()`,
      [linkId, device.deviceId, ...DETAILS.map((name) => device[name])],
    );
  }
}
