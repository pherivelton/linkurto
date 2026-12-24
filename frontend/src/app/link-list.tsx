import { listLinks, shortUrl } from "@/lib/api";
import { CopyButton } from "./copy-button";
import { DeleteButton } from "./delete-link";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export async function LinkList() {
  const links = await listLinks();

  if (links.length === 0) {
    return (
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
          <p className="text-sm break-all text-zinc-700 dark:text-zinc-300">
            {link.url}
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {link.clicks} {link.clicks === 1 ? "clique" : "cliques"} · criado em{" "}
            <time dateTime={link.createdAt}>
              {dateFormat.format(new Date(link.createdAt))}
            </time>
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <CopyButton text={shortUrl(link.code)} />
            <DeleteButton
              link={{
                id: link.id,
                shortUrl: shortUrl(link.code),
                url: link.url,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
