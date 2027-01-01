import { CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  days,
  hours,
  minutes,
  ThrottlerException,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { createHash } from 'node:crypto';
import type { Account } from '../auth/users.service.js';
import { DevicesService, type LinkDevices } from './devices.service.js';
import type { Link } from './link.entity.js';
import {
  createLinkSchema,
  devicesCursorSchema,
  linkIdSchema,
  statsPeriodSchema,
  updateLinkSchema,
  type CreateLink,
  type UpdateLink,
} from './links.schemas.js';
import { LinksService, type LinkPage } from './links.service.js';
import { StatsService, type LinkStats } from './stats.service.js';

// Limites de cada conta. As estatísticas e os aparelhos somam em uma contagem só;
// editar e excluir, em outra; e a lista tem a dela, porque a tela a recarrega a
// cada mudança.
const LINKS_PER_HOUR = 30;
// Um código usado não volta: criar e excluir sem parar gastaria os bons.
const CUSTOM_CODES_PER_DAY = 20;
const QUERIES_PER_MINUTE = 60;
const CHANGES_PER_MINUTE = 60;

@Controller('links')
export class LinksController {
  constructor(
    private readonly links: LinksService,
    private readonly stats: StatsService,
    private readonly devices: DevicesService,
    @Inject(ThrottlerStorage) private readonly attempts: ThrottlerStorage,
  ) {}

  @Post()
  async create(
    @Body({ schema: createLinkSchema }) body: CreateLink,
    @CurrentUser() { id: userId, email }: Account,
  ): Promise<Link> {
    await this.count(
      `create-link:${userId}`,
      hours(1),
      LINKS_PER_HOUR,
      `Você já criou ${LINKS_PER_HOUR} links na última hora. Espere um pouco e tente de novo`,
    );
    // Pelo e-mail: com o id, excluir a conta e recriá-la zeraria a contagem. Só o
    // hash, porque ela continua na memória depois da exclusão.
    const person = createHash('sha256').update(email).digest('hex');
    return this.links.create(body, userId, () =>
      this.count(
        `custom-code:${person}`,
        days(1),
        CUSTOM_CODES_PER_DAY,
        `code: você já criou ${CUSTOM_CODES_PER_DAY} links com código próprio nas últimas 24 horas. Sem ele, o link recebe um código sorteado`,
      ),
    );
  }

  @Get()
  async list(
    @Query('after', { schema: linkIdSchema.optional() })
    after: number | undefined,
    @CurrentUser('id') userId: number,
  ): Promise<LinkPage> {
    await this.countQuery('list-links', userId);
    return this.links.list(userId, after);
  }

  @Get(':id/stats')
  async getStats(
    @Param('id', { schema: linkIdSchema }) id: number,
    @Query('days', { schema: statsPeriodSchema }) period: number,
    @CurrentUser('id') userId: number,
  ): Promise<LinkStats> {
    await this.countQuery('query-link', userId);
    return this.stats.get(id, userId, period);
  }

  @Get(':id/devices')
  async getDevices(
    @Param('id', { schema: linkIdSchema }) id: number,
    @Query('after', { schema: devicesCursorSchema }) after: string | undefined,
    @CurrentUser('id') userId: number,
  ): Promise<LinkDevices> {
    await this.countQuery('query-link', userId);
    return this.devices.list(id, userId, after);
  }

  @Patch(':id')
  async update(
    @Param('id', { schema: linkIdSchema }) id: number,
    @Body({ schema: updateLinkSchema }) body: UpdateLink,
    @CurrentUser('id') userId: number,
  ): Promise<Link> {
    await this.countChange(userId);
    return this.links.update(id, userId, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @Param('id', { schema: linkIdSchema }) id: number,
    @CurrentUser('id') userId: number,
  ): Promise<void> {
    await this.countChange(userId);
    return this.links.remove(id, userId);
  }

  private countQuery(
    counter: 'list-links' | 'query-link',
    userId: number,
  ): Promise<void> {
    return this.count(
      `${counter}:${userId}`,
      minutes(1),
      QUERIES_PER_MINUTE,
      'Muitas consultas em pouco tempo. Espere 1 minuto e tente de novo',
    );
  }

  private countChange(userId: number): Promise<void> {
    return this.count(
      `change-link:${userId}`,
      minutes(1),
      CHANGES_PER_MINUTE,
      'Muitas mudanças em pouco tempo. Espere 1 minuto e tente de novo',
    );
  }

  /** Depois da validação: um pedido inválido não gasta o limite. */
  private async count(
    key: string,
    ttl: number,
    limit: number,
    message: string,
  ): Promise<void> {
    const { isBlocked } = await this.attempts.increment(
      key,
      ttl,
      limit,
      0,
      'link',
    );
    if (isBlocked) throw new ThrottlerException(message);
  }
}
