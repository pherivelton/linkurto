"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

type LoadErrorProps = {
  title: string;
  retry: () => void;
  /** Para onde levar o foco quando a página carrega e este botão some. */
  focusSelector: string;
};

export function LoadError({ title, retry, focusSelector }: LoadErrorProps) {
  const retried = useRef(false);
  const query = useSearchParams().toString();
  const failedQuery = useRef(query);

  // O Next.js só tira o erro da tela quando o caminho muda. Sem isto, voltar para
  // outra página da mesma lista mudaria o endereço e deixaria o erro.
  useEffect(() => {
    if (failedQuery.current === query) return;
    failedQuery.current = query;
    retried.current = true;
    retry();
  }, [query, retry]);

  useEffect(
    () => () => {
      if (!retried.current) return;
      // O Next.js mantém escondidas as páginas visitadas, com os títulos delas.
      [...document.querySelectorAll<HTMLElement>(focusSelector)]
        .find((heading) => heading.checkVisibility())
        ?.focus();
    },
    [focusSelector],
  );

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-4 py-10 sm:py-16">
      <div role="alert" className="flex flex-col gap-4">
        <h1 tabIndex={-1} className="text-2xl font-semibold">
          {title}
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          A API não respondeu. Confira se o backend está no ar e tente de novo.
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          retried.current = true;
          retry();
        }}
        className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85"
      >
        Tentar de novo
      </button>
    </main>
  );
}
