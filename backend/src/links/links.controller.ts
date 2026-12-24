import { CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import type { Link } from './link.entity.js';
import {
  createLinkSchema,
  linkIdSchema,
  type CreateLink,
} from './links.schemas.js';
import { LinksService } from './links.service.js';

@Controller('links')
export class LinksController {
  constructor(private readonly links: LinksService) {}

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

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: linkIdSchema }) id: number,
    @CurrentUser('id') userId: number,
  ): Promise<void> {
    return this.links.remove(id, userId);
  }
}
