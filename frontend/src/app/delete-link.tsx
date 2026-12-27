"use client";

import {
  createContext,
  use,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { deleteLinkAction } from "./actions";

type LinkToDelete = { id: number; shortUrl: string; url: string };

const AskToDelete = createContext<(link: LinkToDelete) => void>(() => {});

export function DeleteButton({ link }: { link: LinkToDelete }) {
  const ask = use(AskToDelete);
  return (
    <button
      type="button"
      onClick={() => ask(link)}
      aria-label={`Excluir ${link.shortUrl}`}
      className="rounded-lg border border-zinc-400 px-3 py-1 text-sm font-medium text-red-700 hover:bg-zinc-100 dark:border-zinc-600 dark:text-red-400 dark:hover:bg-zinc-800"
    >
      Excluir
    </button>
  );
}

/**
 * A confirmação e o aviso ficam fora da lista porque o item some ao ser
 * excluído, e levaria os dois junto.
 */
export function DeleteLinkDialog({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const notice = useRef<HTMLParagraphElement>(null);
  const [link, setLink] = useState<LinkToDelete>();
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState("");
  const [pending, startTransition] = useTransition();

  // Ao sair da página, o Next.js só a esconde. Aberta, a confirmação bloquearia
  // os cliques na outra página.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => element?.close();
  }, []);

  function ask(link: LinkToDelete) {
    setLink(link);
    setError("");
    setDeleted("");
    dialog.current?.showModal();
  }

  function confirm() {
    if (!link || pending) return;
    setError("");
    startTransition(async () => {
      const result = await deleteLinkAction(link.id);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setDeleted(link.shortUrl);
      dialog.current?.close();
      // O botão que abriu a confirmação vai sumir; sem isto, o foco se perde.
      notice.current?.focus();
    });
  }

  return (
    <AskToDelete value={ask}>
      <p
        ref={notice}
        role="status"
        tabIndex={-1}
        className="text-sm break-all text-green-800 empty:sr-only dark:text-green-400"
      >
        {deleted && `Link excluído: ${deleted}`}
      </p>
      {children}
      <dialog
        ref={dialog}
        role="alertdialog"
        aria-labelledby="excluir-titulo"
        // Sem o destino: ele pode ser enorme, e o leitor de tela o leria antes do aviso.
        aria-describedby="excluir-link excluir-aviso"
        // Fechar não interromperia a exclusão, e pareceria que sim. O onCancel é
        // para os navegadores sem closedby, e só impede o primeiro Esc.
        closedby={pending ? "none" : "closerequest"}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-zinc-300 bg-background p-6 text-foreground backdrop:bg-black/50 dark:border-zinc-700"
      >
        <div className="flex flex-col gap-4">
          <h2 id="excluir-titulo" className="text-lg font-semibold">
            Excluir este link?
          </h2>
          <div className="flex flex-col gap-1 text-sm">
            <p id="excluir-link" className="font-medium break-all">
              {link?.shortUrl}
            </p>
            <p className="line-clamp-3 break-all text-zinc-600 dark:text-zinc-400">
              {link?.url}
            </p>
            <div id="excluir-aviso" className="flex flex-col gap-1">
              <p>Quem abrir o link curto não chegará mais ao endereço.</p>
              <p>O código não poderá ser usado de novo, nem por você.</p>
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {error}
            </p>
          )}
          <p role="status" className="sr-only">
            {pending && "Excluindo o link…"}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (!pending) dialog.current?.close();
              }}
              aria-disabled={pending}
              className="rounded-lg border border-zinc-400 px-4 py-2 font-medium hover:bg-zinc-100 aria-disabled:opacity-60 dark:border-zinc-600 dark:hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirm}
              aria-disabled={pending}
              className="rounded-lg bg-red-700 px-4 py-2 font-medium text-white hover:bg-red-800 aria-disabled:opacity-60"
            >
              {pending ? "Excluindo…" : "Excluir"}
            </button>
          </div>
        </div>
      </dialog>
    </AskToDelete>
  );
}
