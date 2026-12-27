import { createHmac } from 'node:crypto';
import type { EntityManager, FindOptionsWhere } from 'typeorm';
import { Link } from './link.entity.js';
import { RetiredCode } from './retired-code.entity.js';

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
  if (codes.length > 0) {
    await manager
      .createQueryBuilder()
      .insert()
      .into(RetiredCode)
      .values(codes.map((code) => ({ hash: hashOf(code, key) })))
      // A marca pode já existir, se a chave foi trocada e depois voltou.
      .orIgnore()
      .execute();
  }
  return codes;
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

/** Um hash sem chave não bastaria: testar todos os códigos curtos é rápido. */
const hashOf = (code: string, key: string) =>
  createHmac('sha256', key).update(code).digest();
