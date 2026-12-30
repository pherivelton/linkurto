import { randomInt } from 'node:crypto';

const ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const CODE_LENGTH = 6; // 62^6, cerca de 56 bilhões de combinações

// Aceita o hífen dos códigos escolhidos por quem cria o link. O máximo é o da
// coluna no banco.
export const CODE_PATTERN = /^[A-Za-z0-9-]{1,30}$/;

export function generateCode(): string {
  return Array.from(
    { length: CODE_LENGTH },
    () => ALPHABET[randomInt(ALPHABET.length)],
  ).join('');
}
