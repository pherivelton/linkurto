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
      className="button-secondary button-small text-danger"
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
        className="notice-success empty:sr-only"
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
        className="dialog"
      >
        <div className="flex flex-col gap-5">
          <h2 id="excluir-titulo" className="text-xl font-bold">
            Excluir este link?
          </h2>
          <div className="flex flex-col gap-1 text-sm">
            <p id="excluir-link" className="font-semibold break-all">
              {link?.shortUrl}
            </p>
            <p className="line-clamp-3 break-all text-muted">
              {link?.url}
            </p>
            <div id="excluir-aviso" className="flex flex-col gap-1">
              <p>Quem abrir o link curto não chegará mais ao endereço.</p>
              <p>O código não poderá ser usado de novo, nem por você.</p>
            </div>
          </div>
          {error && (
            <p role="alert" className="notice-error">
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
              className="button-secondary"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirm}
              aria-disabled={pending}
              className="button-danger"
            >
              {pending ? "Excluindo…" : "Excluir"}
            </button>
          </div>
        </div>
      </dialog>
    </AskToDelete>
  );
}
