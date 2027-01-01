import Link from "next/link";
import { listLinks, shortUrl, type LinkPage } from "@/lib/api";
import { clicksLabel } from "@/lib/clicks-label";
import { ContactLink } from "./contact-link";
import { CopyButton } from "./copy-button";
import { DeleteButton } from "./delete-link";
import { EditButton } from "./edit-link";
import { LinkUrl } from "./link-url";
import { ListPages } from "./list-pages";
import { LocalTime } from "./local-time";

export async function LinkList({
  searchParams,
}: Pick<PageProps<"/">, "searchParams">) {
  // Repetido no endereço, vira uma lista, que a API recusa como texto.
  const after = (await searchParams).after?.toString();
  const result = await listLinks(after);
  const page = result && "data" in result ? result.data : null;
  const message = page && pageMessage(page, after);

  return (
    <>
      {/* Anuncia a troca de página. Fica também junto do erro, para a próxima
          ser anunciada. */}
      <p
        role="status"
        className="text-sm text-zinc-600 empty:sr-only dark:text-zinc-400"
      >
        {/* Com o after na key, um texto igual volta a ser anunciado. */}
        {message && <span key={after}>{message}</span>}
      </p>
      {page ? (
        <Links page={page} isFirst={!after} />
      ) : (
        // Com o after na key, um aviso igual volta a ser anunciado.
        <p
          key={`error-${after}`}
          role="alert"
          className="py-4 text-red-700 dark:text-red-400"
        >
          {result && "error" in result
            ? `Não foi possível mostrar seus links. ${result.error}`
            : "Esta página não existe."}
        </p>
      )}
      <ListPages
        // #seus-links: sem ele, a tela pararia no formulário, antes da lista.
        first="/#seus-links"
        isFirst={!after}
        next={page?.nextCursor ? `/?after=${page.nextCursor}#seus-links` : null}
        firstLabel="Ver os mais novos"
        nextLabel="Próximos links"
      />
    </>
  );
}

/** Vazio quando todos os links cabem em uma página. */
function pageMessage({ links, nextCursor }: LinkPage, after?: string): string {
  if (!after)
    return nextCursor ? `Aqui estão os ${links.length} mais novos.` : "";
  // Os que faltavam foram excluídos depois da página anterior.
  if (links.length === 0) return "Não há mais links nesta página.";
  return "Continuação da lista, com os links mais antigos.";
}

function Links({ page, isFirst }: { page: LinkPage; isFirst: boolean }) {
  // Um objeto só para o texto e os botões: o React o escreve uma vez na página.
  // Com 100 URLs longas, cada cópia a mais pesaria até uns 1,2 MB. Os campos são
  // escolhidos, para um campo novo da API não ir ao navegador sem querer.
  const links = page.links.map((link) => ({
    ...link,
    forBrowser: {
      id: link.id,
      shortUrl: shortUrl(link.code),
      url: link.url,
      expiresAt: link.expiresAt,
    },
  }));

  if (links.length === 0) {
    return isFirst && (
      <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
        Você ainda não tem links. Cole uma URL no campo acima para criar o
        primeiro.
      </p>
    );
  }

  return (
    // O Safari ignora a lista sem marcadores; o role a devolve ao VoiceOver.
    <ul role="list" className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {links.map((link) => (
        <li key={link.id} className="flex flex-col gap-1 py-4">
          <a
            href={shortUrl(link.code)}
            target="_blank"
            rel="noreferrer"
            className="self-start font-medium break-all text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
          >
            {shortUrl(link.code)}
          </a>
          <LinkUrl link={link.forBrowser} />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {clicksLabel(link.clicks)} · criado em{" "}
            <LocalTime date={link.createdAt} />
          </p>
          {link.urlChangedAt && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              URL trocada em <LocalTime date={link.urlChangedAt} />
            </p>
          )}
          {link.expiresAt && <Expiry date={link.expiresAt} />}
          {link.disabledAt && (
            <p className="text-sm font-medium text-red-700 dark:text-red-400">
              Desativado em <LocalTime date={link.disabledAt} /> por quem
              administra o linkurto. O link não abre mais. Para contestar, escreva
              para <ContactLink />.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <CopyButton text={shortUrl(link.code)} />
            <Link
              href={`/links/${link.id}`}
              aria-label={`Estatísticas de ${shortUrl(link.code)}`}
              className="rounded-lg border border-zinc-400 px-3 py-1 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800"
            >
              Estatísticas
            </Link>
            {/* A API os recusaria. */}
            {!link.disabledAt && (
              <>
                <EditButton link={link.forBrowser} />
                <DeleteButton link={link.forBrowser} />
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Expiry({ date }: { date: string }) {
  return new Date(date) <= new Date() ? (
    <p className="text-sm font-medium text-red-700 dark:text-red-400">
      Expirado em <LocalTime date={date} />
    </p>
  ) : (
    <p className="text-sm text-zinc-600 dark:text-zinc-400">
      Vale até <LocalTime date={date} />
    </p>
  );
}
