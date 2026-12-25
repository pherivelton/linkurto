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
import { isIP } from 'node:net';
import { LinkUnavailableFilter } from './link-unavailable.filter.js';
import { LinksService } from './links.service.js';
import { referrerHost } from './referrer-host.js';

// Limites de cada endereço por minuto. Sem eles, um programa abrindo links sem
// parar encheria o banco, porque o clique não exige login.
const CLICKS_PER_LINK = 60;
const CLICKS_PER_ADDRESS = 300;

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
    // O Express não confere o que vem em X-Forwarded-For. O que não é um IP
    // conta junto, para um texto diferente a cada vez não escapar do limite.
    const address = isIP(ip) ? normalizeIp(ip) : 'desconhecido';
    return (
      (await this.isBlocked(`click:${address}:${code}`, CLICKS_PER_LINK)) ||
      (await this.isBlocked(`click:${address}`, CLICKS_PER_ADDRESS))
    );
  }

  private async isBlocked(key: string, limit: number): Promise<boolean> {
    const { isBlocked } = await this.attempts.increment(
      key,
      minutes(1),
      limit,
      0,
      'click',
    );
    return isBlocked;
  }
}
