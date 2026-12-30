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

  useLayoutEffect(() => {
    if (requiresSignIn(pathname)) seen.current = true;
    else if (seen.current && pathname === "/entrar") {
      window.location.replace("/entrar");
    }
  }, [pathname]);

  return null;
}
