import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { open, type CityResponse, type Reader } from 'maxmind';
import type { Env } from '../config/env.js';
import type { LinkDevice } from './link-device.entity.js';

type Location = Pick<LinkDevice, 'city' | 'state' | 'latitude' | 'longitude'>;

/**
 * Estima o local de um IP em um arquivo deste computador, para o IP não ir para
 * outra empresa. Qualquer problema com o arquivo só deixa o local vazio.
 */
@Injectable()
export class LocationService implements OnModuleInit {
  private readonly logger = new Logger(LocationService.name);
  private cities?: Reader<CityResponse>;

  constructor(private readonly config: ConfigService<Env, true>) {}

  async onModuleInit(): Promise<void> {
    const path = this.config.get('GEOIP_DB', { infer: true });
    if (!path) return;
    try {
      this.cities = await open<CityResponse>(path);
    } catch (error) {
      this.logger.error('GEOIP_DB não abriu', {
        reason: (error as Error).message,
      });
    }
  }

  find(ip: string | null): Location {
    try {
      const found = ip ? this.cities?.get(ip) : null;
      return {
        city: found?.city?.names.en.slice(0, 100) || null,
        state: found?.subdivisions?.[0]?.names.en.slice(0, 100) || null,
        latitude: found?.location?.latitude ?? null,
        longitude: found?.location?.longitude ?? null,
      };
    } catch {
      // Um arquivo estragado no meio abre, mas falha em alguns endereços.
      return { city: null, state: null, latitude: null, longitude: null };
    }
  }
}
