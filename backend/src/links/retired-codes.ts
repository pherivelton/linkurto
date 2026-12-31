import { createHmac } from 'node:crypto';
import type { EntityManager, FindOptionsWhere } from 'typeorm';
import { Link } from './link.entity.js';
import { RetiredCode } from './retired-code.entity.js';

// O código vazio, que nenhum link pode ter.
const KEY_MARK = '';

/**
 * Apaga os links e aposenta os códigos deles, na transação de quem chama. Todo
 * link é apagado por aqui: de outro jeito, o código ficaria livre para outra
 * pessoa. Devolve os códigos apagados.
 */
export async function deleteLinks(
  manager: EntityManager,
  where: FindOptionsWhere<Link>,
  key: string,
): Promise<string[]> {
  const { raw } = await manager
    .createQueryBuilder()
    .delete()
    .from(Link)
    .where(where)
    .returning('code')
    .execute();
  const codes = (raw as Pick<Link, 'code'>[]).map(({ code }) => code);
  if (codes.length > 0) await retire(manager, codes, key);
  return codes;
}

/**
 * Deixa no banco a marca da chave da API, para o comando que exclui contas saber
 * se a dele é a mesma: com outra, os códigos ficariam livres, sem nenhum aviso.
 * Devolve se a chave é nova neste banco.
 */
export async function markKey(
  manager: EntityManager,
  key: string,
): Promise<boolean> {
  return (await retire(manager, [KEY_MARK], key)) > 0;
}

/** Se a API já iniciou neste banco com esta chave. */
export function isKeyMarked(
  manager: EntityManager,
  key: string,
): Promise<boolean> {
  return isRetired(manager, KEY_MARK, key);
}

/**
 * Se o código já foi de um link excluído. Confira depois de inserir o link, na
 * mesma transação: inserir espera uma exclusão em andamento, que antes disso
 * passaria despercebida.
 */
export function isRetired(
  manager: EntityManager,
  code: string,
  key: string,
): Promise<boolean> {
  return manager.existsBy(RetiredCode, { hash: hashOf(code, key) });
}

/** Devolve quantas marcas são novas. */
async function retire(
  manager: EntityManager,
  codes: string[],
  key: string,
): Promise<number> {
  const { raw } = await manager
    .createQueryBuilder()
    .insert()
    .into(RetiredCode)
    .values(codes.map((code) => ({ hash: hashOf(code, key) })))
    // A marca pode já existir: a da chave, a cada início, e a de um código, se a
    // chave foi trocada e depois voltou.
    .orIgnore()
    .returning('hash')
    .execute();
  return (raw as unknown[]).length;
}

/** Um hash sem chave não bastaria: testar todos os códigos curtos é rápido. */
const hashOf = (code: string, key: string) =>
  createHmac('sha256', key).update(code).digest();
