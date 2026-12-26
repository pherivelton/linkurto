import { isIP } from 'node:net';

/**
 * O endereço de quem acessa, sempre no mesmo formato. O Express não confere o
 * que vem em X-Forwarded-For; o que não é um IP vira null.
 */
export function clientAddress(ip: string | undefined): string | null {
  // Um IPv4 dentro de um IPv6, ou um IPv6 com a interface de rede no fim.
  const address = (ip ?? '')
    .replace(/^::ffff:(?=\d+\.)/i, '')
    .replace(/%.*$/, '');
  return isIP(address) ? address : null;
}
