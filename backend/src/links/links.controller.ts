import { Public } from '@nestjs/authentication';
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

// Aberto só até a tela saber entrar (tarefa 12 de tasks/todo.md).
@Public()
@Controller('links')
export class LinksController {
  constructor(private readonly links: LinksService) {}

  @Post()
  create(@Body({ schema: createLinkSchema }) body: CreateLink): Promise<Link> {
    return this.links.create(body);
  }

  @Get()
  findAll(): Promise<Link[]> {
    return this.links.findAll();
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: linkIdSchema }) id: number): Promise<void> {
    return this.links.remove(id);
  }
}
