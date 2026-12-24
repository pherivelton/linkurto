"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main
      role="alert"
      className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-4 py-10 sm:py-16"
    >
      <h1 className="text-2xl font-semibold">
        Não foi possível carregar seus links
      </h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        A API não respondeu. Confira se o backend está no ar e tente de novo.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85"
      >
        Tentar de novo
      </button>
    </main>
  );
}
