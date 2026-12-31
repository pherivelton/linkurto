import { deleteAccount } from './auth/delete-account.js';
import { Session } from './auth/session.entity.js';
import { User } from './auth/user.entity.js';
import { envSchema } from './config/env.js';
import db from './database/data-source.js';
import { Link } from './links/link.entity.js';
import { RetiredCode } from './links/retired-code.entity.js';
import { isKeyMarked } from './links/retired-codes.js';

// Os comandos de quem administra: npm run moderate. Usam o banco direto, porque
// subir a API inteira começaria também a limpeza.
const USAGE = `Como usar, na pasta backend:
  npm run moderate -- show-link <código>
  npm run moderate -- disable-link <código>
  npm run moderate -- enable-link <código>
  npm run moderate -- disable-account <e-mail>
  npm run moderate -- enable-account <e-mail>
  npm run moderate -- delete-account <e-mail>

delete-account não tem volta, e vale também para uma conta bloqueada:
- os links desativados um a um ficam, sem dono, e mostram que foram desativados;
- os outros são apagados. Para um link de abuso ficar, use disable-link antes;
- o e-mail fica livre, e a pessoa pode se cadastrar de novo.`;

/** Um pedido que não dá para atender. A mensagem vai para o terminal. */
class Refusal extends Error {}

type LinkRow = {
  url: string;
  createdAt: Date;
  urlChangedAt: Date | null;
  clicks: number;
  disabledAt: Date | null;
  email: string | null;
  accountDisabledAt: Date | null;
};

async function findLink(code: string): Promise<LinkRow> {
  const [link] = await db.query<LinkRow[]>(
    `SELECT links.*, users.email, users."disabledAt" AS "accountDisabledAt"
      FROM links LEFT JOIN users ON users.id = links."userId" WHERE code = $1`,
    [code],
  );
  if (!link)
    throw new Refusal(`Não existe um link com o código ${visible(code)}.`);
  return link;
}

async function showLink(code: string): Promise<string> {
  const link = await findLink(code);
  return [
    `URL: ${visible(link.url)}`,
    // O endereço pode imitar outro, com letras parecidas ou um "@" no meio.
    `Site que abre: ${new URL(link.url).host}`,
    `Criado em: ${format(link.createdAt)}`,
    `URL trocada em: ${link.urlChangedAt ? format(link.urlChangedAt) : 'nunca'}`,
    `Cliques: ${link.clicks}`,
    `Link desativado em: ${link.disabledAt ? format(link.disabledAt) : 'não está'}`,
    ...(link.email
      ? [
          `Conta: ${visible(link.email)}`,
          `Conta bloqueada em: ${link.accountDisabledAt ? format(link.accountDisabledAt) : 'não está'}`,
        ]
      : ['Conta: nenhuma']),
  ].join('\n');
}

async function disableLink(code: string): Promise<string> {
  await db.query(
    `UPDATE links SET "disabledAt" = now()
      WHERE code = $1 AND "disabledAt" IS NULL`,
    [code],
  );
  const { disabledAt } = await findLink(code);
  return `O link ${code} está desativado desde ${format(disabledAt!)}.`;
}

async function enableLink(code: string): Promise<string> {
  await db.query(
    `UPDATE links SET "disabledAt" = NULL
      WHERE code = $1 AND "userId" IS NOT NULL`,
    [code],
  );
  const { disabledAt, accountDisabledAt } = await findLink(code);
  if (disabledAt) {
    throw new Refusal(
      `O link ${code} não tem dono, porque a conta foi excluída ou é de antes do login, e não pode ser reativado.`,
    );
  }
  return accountDisabledAt
    ? `O link ${code} não está desativado, mas continua fora do ar: a conta dele está bloqueada.`
    : `O link ${code} não está desativado.`;
}

/**
 * Muda a conta e apaga as sessões dela em um comando só. No desbloqueio também:
 * uma entrada que já tinha passado pela senha pode ter gravado uma sem que o
 * bloqueio a visse.
 */
async function changeAccount(email: string, disabled: boolean) {
  const [account] = await db.query<{ disabledAt: Date }[]>(
    `WITH account AS (
        UPDATE users
        SET "disabledAt" = CASE WHEN $2 THEN COALESCE("disabledAt", now()) END
        WHERE email = $1 RETURNING id, "disabledAt"
      ), ended AS (
        DELETE FROM sessions WHERE "userId" IN (SELECT id::text FROM account)
      )
      SELECT "disabledAt" FROM account`,
    [email.toLowerCase(), disabled],
  );
  if (!account)
    throw new Refusal(`Não existe uma conta com ${visible(email)}.`);
  return account;
}

async function disableAccount(email: string): Promise<string> {
  const { disabledAt } = await changeAccount(email, true);
  return `A conta ${email} está bloqueada desde ${format(disabledAt)}.`;
}

async function enableAccount(email: string): Promise<string> {
  await changeAccount(email, false);
  return `A conta ${email} não está bloqueada. A pessoa precisa entrar de novo.`;
}

async function removeAccount(email: string): Promise<string> {
  // Antes de apagar: sem a chave certa, os códigos dos links ficariam livres.
  const key = envSchema.shape.RETIRED_CODES_KEY.safeParse(
    process.env.RETIRED_CODES_KEY,
  );
  if (!key.success)
    throw new Refusal(`RETIRED_CODES_KEY: ${key.error.issues[0].message}`);
  if (!(await isKeyMarked(db.manager, key.data)))
    throw new Refusal(
      'RETIRED_CODES_KEY: não é a chave que a API usa neste banco. Confira o backend/.env. Se você acabou de atualizar, reinicie antes a API que já está em uso, com a chave dela.',
    );
  await db.transaction(async (manager) => {
    const user = await manager.findOne(User, {
      where: { email: email.toLowerCase() },
      select: { id: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!user) throw new Refusal(`Não existe uma conta com ${visible(email)}.`);
    await deleteAccount(manager, user.id, key.data);
  });
  return `A conta ${email} foi excluída. O e-mail está livre: a pessoa pode se cadastrar de novo.`;
}

const format = (date: Date) =>
  date.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/**
 * Escreve o código dos caracteres invisíveis: eles poderiam apagar a tela, ou
 * inverter e esconder uma parte do endereço de quem o analisa.
 */
const visible = (text: string) =>
  text.replace(
    /[\p{C}\p{Zl}\p{Zp}]/gu,
    (character) => `\\u{${character.codePointAt(0)!.toString(16)}}`,
  );

const COMMANDS = new Map([
  ['show-link', showLink],
  ['disable-link', disableLink],
  ['enable-link', enableLink],
  ['disable-account', disableAccount],
  ['enable-account', enableAccount],
  ['delete-account', removeAccount],
]);

const [name, target, ...extra] = process.argv.slice(2);
const command = COMMANDS.get(name);
try {
  if (!command || !target || extra.length > 0) throw new Refusal(USAGE);
  // As que `deleteAccount` usa. O padrão do data-source.ts só acha as compiladas.
  db.setOptions({ entities: [Link, RetiredCode, Session, User] });
  await db.initialize();
  console.log(await command(target));
} catch (error) {
  if (!(error instanceof Refusal)) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (db.isInitialized) await db.destroy();
}
