"use client";

import { useEffect, useRef } from "react";

export default function ErrorPage({ retry }: { retry: () => void }) {
  const retried = useRef(false);

  // Quando a lista carrega, este botão some; sem isto, o foco se perde.
  useEffect(
    () => () => {
      if (retried.current) document.getElementById("seus-links")?.focus();
    },
    [],
  );

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-4 py-10 sm:py-16">
      <div role="alert" className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">
          Não foi possível carregar seus links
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
