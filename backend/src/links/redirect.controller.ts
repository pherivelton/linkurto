import { Public } from '@nestjs/authentication';
import {
  Controller,
  Get,
  Head,
  Header,
  Headers,
  Inject,
  Ip,
  Param,
  Redirect,
  UseFilters,
  type HttpRedirectResponse,
} from '@nestjs/common';
import { minutes, normalizeIp, ThrottlerStorage } from '@nestjs/throttler';
import { LinkUnavailableFilter } from './link-unavailable.filter.js';
import { LinksService } from './links.service.js';
import { referrerHost } from './referrer-host.js';

// Por endereço e link. Sem ele, um programa abrindo o link sem parar encheria o
// banco, porque o clique não exige login.
const CLICKS_PER_MINUTE = 60;

// Fica na raiz para o link ser curto: /aB3xK9. Por aceitar qualquer caminho de
// um nível, precisa ser registrado depois das rotas fixas, como /links.
@Public()
@Controller()
@UseFilters(LinkUnavailableFilter)
export class RedirectController {
  constructor(
    private readonly links: LinksService,
    @Inject(ThrottlerStorage) private readonly attempts: ThrottlerStorage,
  ) {}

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
  async open(
    @Param('code') code: string,
    @Ip() ip: string,
    @Headers('referer') referer?: string,
  ): Promise<HttpRedirectResponse> {
    // Antes da contagem, para um código inventado não ocupar memória.
    const url = await this.links.getUrl(code);
    // Acima do limite, o link abre do mesmo jeito, mas não conta nem registra.
    if (!(await this.isOverLimit(ip, code))) {
      await this.links.registerClick(code, referrerHost(referer));
    }
    return { url, statusCode: 302 };
  }

  private async isOverLimit(ip: string, code: string): Promise<boolean> {
    const { isBlocked } = await this.attempts.increment(
      `click:${normalizeIp(ip)}:${code}`,
      minutes(1),
      CLICKS_PER_MINUTE,
      0,
      'click',
    );
    return isBlocked;
  }
}
