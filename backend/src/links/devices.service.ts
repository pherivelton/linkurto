import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { LinkDevice } from './link-device.entity.js';

/** O que se sabe de quem clicou. */
export type Visitor = Pick<LinkDevice, 'deviceId' | 'ip'>;

@Injectable()
export class DevicesService {
  /**
   * Cria a linha do aparelho no primeiro clique e a atualiza nos próximos. É o
   * banco que garante uma só, mesmo com cliques simultâneos.
   */
  async save(
    manager: EntityManager,
    linkId: number,
    { deviceId, ip }: Visitor,
  ): Promise<void> {
    await manager.query(
      `INSERT INTO link_devices ("linkId", "deviceId", ip) VALUES ($1, $2, $3)
       ON CONFLICT ("linkId", "deviceId") DO UPDATE SET
         ip = EXCLUDED.ip,
         clicks = link_devices.clicks + 1,
         "lastSeenAt" = now()`,
      [linkId, deviceId, ip],
    );
  }
}
