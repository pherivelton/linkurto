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
  Res,
  UseFilters,
  type HttpRedirectResponse,
} from '@nestjs/common';
import {
  days,
  minutes,
  normalizeIp,
  ThrottlerStorage,
} from '@nestjs/throttler';
import type { Response } from 'express';
import { clientAddress } from '../common/client-address.js';
import {
  DEVICE_COOKIE,
  deviceCookieOptions,
  readDeviceId,
} from './device-cookie.js';
import { LinkUnavailableFilter } from './link-unavailable.filter.js';
import { LinksService } from './links.service.js';
import { referrerHost } from './referrer-host.js';

// Limites de cada endereço por minuto. Sem eles, um programa abrindo links sem
// parar encheria o banco, porque o clique não exige login.
const CLICKS_PER_LINK = 60;
const CLICKS_PER_ADDRESS = 300;
// Aparelhos que um endereço pode acrescentar a cada link por dia. O cookie é
// fácil de inventar, e sem isto aparelhos falsos encheriam a lista em minutos.
const NEW_DEVICES_PER_DAY = 20;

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
    @Res({ passthrough: true }) response: Response,
    @Headers('referer') referer?: string,
    @Headers('cookie') cookies?: string,
    @Headers('user-agent') userAgent?: string,
    @Headers('sec-fetch-dest') destination = 'document',
    @Headers('sec-purpose') purpose = '',
  ): Promise<HttpRedirectResponse> {
    // Antes da contagem, para um código inventado não ocupar memória.
    const url = await this.links.getUrl(code);
    // O link em uma imagem ou em outro pedaço de uma página, ou carregado pelo
    // navegador antes do clique: ninguém clicou, e registrar daria ao dono do
    // link os dados de quem só viu a página.
    if (destination !== 'document' || purpose.includes('prefetch')) {
      return { url, statusCode: 302 };
    }
    const address = clientAddress(ip);
    // O que não é um IP conta junto, para um texto diferente a cada vez não
    // escapar do limite.
    const counted = address ? normalizeIp(address) : 'desconhecido';
    // Acima do limite, o link abre do mesmo jeito, mas não conta nem registra.
    if (!(await this.isOverLimit(counted, code))) {
      const deviceId = readDeviceId(cookies);
      await this.links.registerClick(
        code,
        referrerHost(referer),
        { deviceId, ip: address, userAgent },
        async () =>
          !(await this.isBlocked(
            `new-device:${counted}:${code}`,
            NEW_DEVICES_PER_DAY,
            days(1),
          )),
      );
      response.cookie(DEVICE_COOKIE, deviceId, deviceCookieOptions);
    }
    return { url, statusCode: 302 };
  }

  private async isOverLimit(address: string, code: string): Promise<boolean> {
    return (
      (await this.isBlocked(`click:${address}:${code}`, CLICKS_PER_LINK)) ||
      (await this.isBlocked(`click:${address}`, CLICKS_PER_ADDRESS))
    );
  }

  private async isBlocked(
    key: string,
    limit: number,
    ttl = minutes(1),
  ): Promise<boolean> {
    const { isBlocked } = await this.attempts.increment(
      key,
      ttl,
      limit,
      0,
      'click',
    );
    return isBlocked;
  }
}
