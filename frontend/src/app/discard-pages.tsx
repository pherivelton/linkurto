"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { requiresSignIn } from "@/lib/requires-sign-in";

/**
 * Se a sessão acaba, o Next.js troca de página sem recarregar, e o botão "voltar"
 * mostraria os dados que ele guardou. Recarregar "/entrar" descarta tudo. Não
 * entra em laço: a página nova começa sem ter mostrado nenhuma com login.
 */
export function DiscardPages() {
  const pathname = usePathname();
  const seen = useRef(false);
  const ended = useRef(false);

  // O React pode começar este componente só depois de a pessoa trocar de página.
  // As que ela viu antes disso não passam pelo efeito de baixo.
  useLayoutEffect(() => {
    const [opened] = performance.getEntriesByType("navigation");
    if (opened) {
      seen.current = new URL(opened.name).pathname !== window.location.pathname;
    }
  }, []);

  useLayoutEffect(() => {
    if (requiresSignIn(pathname)) {
      seen.current = true;
      if (!ended.current) return;
      // Voltou antes de a recarga terminar: esconde os dados até a próxima.
      document.body.hidden = true;
    } else if (!seen.current || pathname !== "/entrar") {
      return;
    }
    ended.current = true;
    window.location.replace("/entrar");
  }, [pathname]);

  return null;
}
