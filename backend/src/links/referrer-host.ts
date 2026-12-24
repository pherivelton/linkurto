const MAX_HOST_LENGTH = 253; // o limite de um nome de domínio

/**
 * Só o domínio do site anterior: o endereço completo pode ter dados pessoais.
 * O valor vem de quem acessa e pode ser qualquer texto; um inválido vira null.
 */
export function referrerHost(referer: string | undefined): string | null {
  const url = URL.parse(referer ?? '');
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  return url.hostname.length <= MAX_HOST_LENGTH ? url.hostname : null;
}
