"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { requiresSignIn } from "@/lib/requires-sign-in";

/** Se uma página com dados já apareceu desde que o navegador carregou tudo. */
let seen = false;

/** Fica no layout, e pode começar depois de a pessoa sair da primeira página. */
export function RememberPages() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (requiresSignIn(pathname)) seen = true;
  }, [pathname]);

  return null;
}

/**
 * Fica em "/entrar". Se a sessão acaba, o Next.js troca de página sem recarregar,
 * e o botão "voltar" mostraria os dados que ele guardou. Recarregar descarta tudo.
 * Não entra em laço: a página nova começa em "/entrar", sem ter mostrado dados.
 */
export function DiscardPages() {
  useLayoutEffect(() => {
    // A primeira página, que RememberPages pode não ter visto.
    const [opened] = performance.getEntriesByType("navigation");
    if (!seen && !(opened && requiresSignIn(new URL(opened.name).pathname))) {
      return;
    }
    const reload = () => window.location.replace("/entrar");
    // Voltar antes de a recarga terminar a cancela: esconde os dados até a próxima.
    // Continua valendo fora desta página, e some com a recarga.
    window.addEventListener("popstate", () => {
      document.body.hidden = true;
      reload();
    });
    reload();
  }, []);

  return null;
}
