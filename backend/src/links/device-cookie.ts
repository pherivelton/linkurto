import type { CookieOptions } from 'express';
import { randomUUID } from 'node:crypto';

// Com __Host-, o navegador só aceita o cookie por HTTPS (ou no localhost) e
// nenhum outro subdomínio consegue trocá-lo.
export const DEVICE_COOKIE = '__Host-device';

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const COOKIE_PATTERN = new RegExp(`(?:^|; ?)${DEVICE_COOKIE}=(${UUID})(?:;|$)`);

/** Dura o mesmo que a linha do aparelho, e cada clique renova os dois. */
export const deviceCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

/** O código do aparelho. Sem cookie, ou com um valor inválido, sorteia outro. */
export function readDeviceId(cookies = ''): string {
  return COOKIE_PATTERN.exec(cookies)?.[1] ?? randomUUID();
}
