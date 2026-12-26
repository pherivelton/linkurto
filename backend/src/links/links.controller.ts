import { CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { DevicesService, type LinkDevices } from './devices.service.js';
import type { Link } from './link.entity.js';
import {
  createLinkSchema,
  linkIdSchema,
  statsPeriodSchema,
  updateLinkSchema,
  type CreateLink,
  type UpdateLink,
} from './links.schemas.js';
import { LinksService } from './links.service.js';
import { StatsService, type LinkStats } from './stats.service.js';

@Controller('links')
export class LinksController {
  constructor(
    private readonly links: LinksService,
    private readonly stats: StatsService,
    private readonly devices: DevicesService,
  ) {}

  @Post()
  create(
    @Body({ schema: createLinkSchema }) body: CreateLink,
    @CurrentUser('id') userId: number,
  ): Promise<Link> {
    return this.links.create(body, userId);
  }

  @Get()
  findAll(@CurrentUser('id') userId: number): Promise<Link[]> {
    return this.links.findAll(userId);
  }

  @Get(':id/stats')
  getStats(
    @Param('id', { schema: linkIdSchema }) id: number,
    @Query('days', { schema: statsPeriodSchema }) period: number,
    @CurrentUser('id') userId: number,
  ): Promise<LinkStats> {
    return this.stats.get(id, userId, period);
  }

  @Get(':id/devices')
  getDevices(
    @Param('id', { schema: linkIdSchema }) id: number,
    @CurrentUser('id') userId: number,
  ): Promise<LinkDevices> {
    return this.devices.list(id, userId);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: linkIdSchema }) id: number,
    @Body({ schema: updateLinkSchema }) body: UpdateLink,
    @CurrentUser('id') userId: number,
  ): Promise<Link> {
    return this.links.update(id, userId, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: linkIdSchema }) id: number,
    @CurrentUser('id') userId: number,
  ): Promise<void> {
    return this.links.remove(id, userId);
  }
}
