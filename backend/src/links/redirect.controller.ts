import { Public } from '@nestjs/authentication';
import {
  Controller,
  Get,
  Head,
  Header,
  Param,
  Redirect,
  UseFilters,
  type HttpRedirectResponse,
} from '@nestjs/common';
import { LinkUnavailableFilter } from './link-unavailable.filter.js';
import { LinksService } from './links.service.js';

// Fica na raiz para o link ser curto: /aB3xK9. Por aceitar qualquer caminho de
// um nível, precisa ser registrado depois das rotas fixas, como /links.
@Public()
@Controller()
@UseFilters(LinkUnavailableFilter)
export class RedirectController {
  constructor(private readonly links: LinksService) {}

  // Sem esta rota, o Express atenderia HEAD com o @Get abaixo e contaria o clique.
  @Head(':code')
  @Redirect()
  @Header('Cache-Control', 'no-store')
  async check(@Param('code') code: string): Promise<HttpRedirectResponse> {
    return { url: await this.links.getUrl(code), statusCode: 302 };
  }

  @Get(':code')
  @Redirect()
  @Header('Cache-Control', 'no-store')
  async open(@Param('code') code: string): Promise<HttpRedirectResponse> {
    return { url: await this.links.registerClick(code), statusCode: 302 };
  }
}
