"use client";

import { useTransition } from "react";
import { signOutAction } from "./actions";

export function SignOutButton() {
  const [pending, startTransition] = useTransition();

  function signOut() {
    if (pending) return;
    startTransition(async () => {
      await signOutAction();
      // Recarrega tudo: o Next.js guarda as páginas visitadas, e o botão
      // "voltar" mostraria os links de quem saiu.
      window.location.replace("/entrar");
    });
  }

  return (
    <button
      type="button"
      onClick={signOut}
      aria-disabled={pending}
      className="rounded-lg border border-zinc-400 px-3 py-1 text-sm font-medium hover:bg-zinc-100 aria-disabled:opacity-60 dark:border-zinc-600 dark:hover:bg-zinc-800"
    >
      {pending ? "Saindo…" : "Sair"}
    </button>
  );
}
