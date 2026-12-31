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
  ThrottlerStorageService,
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
// Os mesmos limites para um bloco IPv6 /48 inteiro. Quem tem um dispõe de
// 65.536 endereços, e cada um teria o próprio limite.
const CLICKS_PER_BLOCK = 3000;
// Por link, para quem abre um deles sem parar não tirar o bloco da lista dos outros.
// O total limita a memória, que cresceria com o número de links.
const NEW_DEVICES_PER_BLOCK_AND_LINK = 200;
const NEW_DEVICES_PER_BLOCK = 2000;
const MISSES_PER_BLOCK = 300;

/** Quem conta: o endereço e, só em IPv6, o bloco /48 em que ele está. */
type Source = { address: string; block: string | null };
/** O máximo de cada contagem. As do bloco vêm primeiro: veja `isOverLimit`. */
type Limits = Record<string, number>;

// Fica na raiz para o link ser curto: /aB3xK9. Por aceitar qualquer caminho de
// um nível, precisa ser registrado depois das rotas fixas, como /links.
@Public()
@Controller()
@UseFilters(LinkUnavailableFilter)
export class RedirectController {
  constructor(
    private readonly links: LinksService,
    @Inject(ThrottlerStorage)
    private readonly attempts: ThrottlerStorageService,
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
      url: await this.findUrl(code, sourceOf(clientAddress(ip))),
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
    const source = sourceOf(address);
    // Antes da contagem de cliques, para um código inventado não ocupar memória.
    const url = await this.findUrl(code, source);
    // O link em uma imagem ou em outro pedaço de uma página, ou carregado pelo
    // navegador antes do clique: ninguém clicou, e registrar daria ao dono do
    // link os dados de quem só viu a página.
    if (destination !== 'document' || purpose.includes('prefetch')) {
      return { url, statusCode: 302 };
    }
    // Acima do limite, o link abre do mesmo jeito, mas não conta nem registra.
    if (!(await this.isOverLimit(clickLimits(source, code), minutes(1)))) {
      const deviceId = readDeviceId(cookies);
      await this.links.registerClick(
        code,
        referrerHost(referer),
        { deviceId, ip: address, userAgent },
        async () =>
          !(await this.isOverLimit(newDeviceLimits(source, code), days(1))),
      );
      response.cookie(DEVICE_COOKIE, deviceId, deviceCookieOptions);
    }
    return { url, statusCode: 302 };
  }

  /**
   * Quem tenta códigos demais que não existem deixa de abrir qualquer um: se os que
   * existem continuassem abrindo, daria para descobri-los do mesmo jeito.
   */
  private async findUrl(code: string, source: Source): Promise<string> {
    await this.refuseGuessing(source);
    try {
      return await this.links.getUrl(code, () => this.refuseGuessing(source));
    } catch (error) {
      // favicon.ico e parecidos nunca seriam um código e não contam.
      if (error instanceof NotFoundException && CODE_PATTERN.test(code)) {
        // Antes, porque um código marcado sem somar no total sairia de graça depois.
        await this.refuseGuessing(source);
        await this.countMiss(source, code);
      }
      throw error;
    } finally {
      // De novo, porque o limite pode ter estourado durante a consulta.
      await this.refuseGuessing(source);
    }
  }

  /**
   * O mesmo código conta uma vez em cada bloco: um link excluído pode ter muitos
   * visitantes, e uma marca por endereço encheria a memória.
   */
  private async countMiss(source: Source, code: string): Promise<void> {
    const seen = `miss:${source.block ?? source.address}:${code}`;
    if ((await this.count(seen, 1, MISSES_WINDOW)).isBlocked) return;
    for (const [key, max] of Object.entries(missLimits(source)))
      await this.count(key, max + 1, MISSES_WINDOW);
  }

  private async refuseGuessing(source: Source): Promise<void> {
    for (const [key, max] of Object.entries(missLimits(source))) {
      if ((await this.hits(key, MISSES_WINDOW)) > max) {
        throw new ThrottlerException(
          'Muitas tentativas de abrir links que não existem. Espere 15 minutos e tente de novo',
        );
      }
    }
  }

  /**
   * Soma 1 em todas as contagens, ou em nenhuma se uma já estiver cheia: um endereço
   * acima do próprio limite não gasta o do bloco. Para na primeira cheia, sem criar
   * as seguintes: um bloco cheio não ocupa memória com cada endereço dele.
   */
  private async isOverLimit(limits: Limits, ttl: number): Promise<boolean> {
    const counts = Object.entries(limits);
    for (const [key, limit] of counts)
      if ((await this.hits(key, ttl)) >= limit) return true;
    let isOver = false;
    for (const [key, limit] of counts)
      // Outro pedido pode ter somado depois da leitura.
      if ((await this.count(key, limit, ttl)).isBlocked) isOver = true;
    return isOver;
  }

  /** Com o limite 0, só lê: devolve o total mais 1, sem somar. */
  private async hits(key: string, ttl: number): Promise<number> {
    // Mesmo só para ler, `increment` cria o registro, e cada endereço teria um.
    if (!this.attempts.storage.has(key)) return 0;
    return (await this.count(key, 0, ttl)).totalHits - 1;
  }

  private count(key: string, limit: number, ttl: number) {
    return this.attempts.increment(key, ttl, limit, 0, 'click');
  }
}

/**
 * O que não é um IP conta junto, para um texto diferente a cada vez não escapar do
 * limite.
 */
function sourceOf(ip: string | null): Source {
  if (!ip) return { address: 'desconhecido', block: null };
  const address = normalizeIp(ip);
  const block = normalizeIp(ip, 48);
  // Um IPv4 não tem bloco: os dois são iguais.
  return { address, block: block === address ? null : block };
}

const clickLimits = ({ address, block }: Source, code: string): Limits => ({
  ...(block && { [`click:${block}`]: CLICKS_PER_BLOCK }),
  [`click:${address}:${code}`]: CLICKS_PER_LINK,
  [`click:${address}`]: CLICKS_PER_ADDRESS,
});

const newDeviceLimits = ({ address, block }: Source, code: string): Limits => ({
  ...(block && {
    [`new-device:${block}`]: NEW_DEVICES_PER_BLOCK,
    [`new-device:${block}:${code}`]: NEW_DEVICES_PER_BLOCK_AND_LINK,
  }),
  [`new-device:${address}:${code}`]: NEW_DEVICES_PER_DAY,
});

const missLimits = ({ address, block }: Source): Limits => ({
  ...(block && { [`miss:${block}`]: MISSES_PER_BLOCK }),
  [`miss:${address}`]: MAX_MISSES,
});
