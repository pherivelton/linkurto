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
      className="button-secondary button-small"
    >
      {pending ? "Saindo…" : "Sair"}
    </button>
  );
}
