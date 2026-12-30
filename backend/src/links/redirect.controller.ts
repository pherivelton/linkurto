import { Public } from '@nestjs/authentication';
import {
  Controller,
  Get,
  Head,
  Header,
  Headers,
  Inject,
  Ip,
  NotFoundException,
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
  ThrottlerException,
  ThrottlerStorage,
} from '@nestjs/throttler';
import type { Response } from 'express';
import { clientAddress } from '../common/client-address.js';
import {
  DEVICE_COOKIE,
  deviceCookieOptions,
  readDeviceId,
} from './device-cookie.js';
import { CODE_PATTERN } from './generate-code.js';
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
// Códigos diferentes que não existem, de cada endereço. Sem isto, daria para testar
// todos os códigos curtos e descobrir para onde levam os links dos outros.
const MAX_MISSES = 30;
const MISSES_WINDOW = minutes(15);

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
  async check(
    @Param('code') code: string,
    @Ip() ip: string,
  ): Promise<HttpRedirectResponse> {
    return {
      url: await this.findUrl(code, countedAddress(clientAddress(ip))),
      statusCode: 302,
    };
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
    const address = clientAddress(ip);
    const counted = countedAddress(address);
    // Antes da contagem de cliques, para um código inventado não ocupar memória.
    const url = await this.findUrl(code, counted);
    // O link em uma imagem ou em outro pedaço de uma página, ou carregado pelo
    // navegador antes do clique: ninguém clicou, e registrar daria ao dono do
    // link os dados de quem só viu a página.
    if (destination !== 'document' || purpose.includes('prefetch')) {
      return { url, statusCode: 302 };
    }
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

  /**
   * Quem tenta códigos demais que não existem deixa de abrir qualquer um: se os que
   * existem continuassem abrindo, daria para descobri-los do mesmo jeito.
   */
  private async findUrl(code: string, address: string): Promise<string> {
    await this.refuseGuessing(address);
    try {
      return await this.links.getUrl(code, () => this.refuseGuessing(address));
    } catch (error) {
      // favicon.ico e parecidos nunca seriam um código e não contam.
      if (error instanceof NotFoundException && CODE_PATTERN.test(code)) {
        // Antes, porque um código marcado sem somar no total sairia de graça depois.
        await this.refuseGuessing(address);
        await this.countMiss(address, code);
      }
      throw error;
    } finally {
      // De novo, porque o limite pode ter estourado durante a consulta.
      await this.refuseGuessing(address);
    }
  }

  /** O mesmo código conta uma vez: um link excluído pode ter muitos visitantes. */
  private async countMiss(address: string, code: string): Promise<void> {
    if (!(await this.isBlocked(`miss:${address}:${code}`, 1, MISSES_WINDOW))) {
      await this.isBlocked(`miss:${address}`, MAX_MISSES + 1, MISSES_WINDOW);
    }
  }

  private async refuseGuessing(address: string): Promise<void> {
    // Com o limite 0, só lê: devolve o total mais 1, sem somar.
    const { totalHits } = await this.attempts.increment(
      `miss:${address}`,
      MISSES_WINDOW,
      0,
      0,
      'click',
    );
    if (totalHits - 1 > MAX_MISSES) {
      throw new ThrottlerException(
        'Muitas tentativas de abrir links que não existem. Espere 15 minutos e tente de novo',
      );
    }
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

/**
 * O que não é um IP conta junto, para um texto diferente a cada vez não escapar do
 * limite.
 */
function countedAddress(address: string | null): string {
  return address ? normalizeIp(address) : 'desconhecido';
}
