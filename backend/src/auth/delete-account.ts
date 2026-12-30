import { type EntityManager, IsNull } from 'typeorm';
import { Link } from '../links/link.entity.js';
import { deleteLinks } from '../links/retired-codes.js';
import { Session } from './session.entity.js';
import { User } from './user.entity.js';

/**
 * Apaga a conta e tudo o que é dela, menos os links desativados e a marca dos
 * códigos dos outros. Quem chama abre a transação e trava a linha da conta antes.
 */
export async function deleteAccount(
  manager: EntityManager,
  id: number,
  key: string,
): Promise<void> {
  await manager.delete(Session, { userId: String(id) });
  // Leva os cliques e aparelhos.
  const codes = await deleteLinks(
    manager,
    { userId: id, disabledAt: IsNull() },
    key,
  );
  // As falhas guardam o código do link, que a pessoa pode ter escolhido. Elas
  // vêm depois dos links, como em `LinksService.remove`: na ordem contrária, as
  // duas exclusões ao mesmo tempo esperariam uma pela outra.
  await manager.query(
    `DELETE FROM click_failures WHERE "linkCode" = ANY($1) OR "linkCode" IN
      (SELECT code FROM links WHERE "userId" = $2)`,
    [codes, id],
  );
  // Os que sobraram estão desativados: quem os abre continua vendo o aviso. Um
  // que foi reativado agora voltaria ao ar sem ninguém para excluí-lo.
  await manager.update(
    Link,
    { userId: id },
    { clicks: 0, disabledAt: () => 'COALESCE("disabledAt", now())' },
  );
  // Eles ficam sem dono quando a conta sai, e nada diz quem os abriu. Só agora,
  // para incluir um clique que estava em andamento.
  for (const table of ['clicks', 'link_devices']) {
    await manager.query(
      `DELETE FROM ${table} WHERE "linkId" IN
        (SELECT id FROM links WHERE "userId" = $1)`,
      [id],
    );
  }
  await manager.delete(User, { id });
}
