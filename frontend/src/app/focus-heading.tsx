"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Ao trocar de página, leva o foco para o título da nova. "after" é outra página
 * da mesma lista; os outros parâmetros, como o período, não tiram o foco do lugar.
 */
export function FocusHeading() {
  const page = `${usePathname()}?${useSearchParams().get("after") ?? ""}`;
  const previous = useRef(page);

  useEffect(() => {
    // Na primeira página, o foco já começa no lugar certo.
    if (previous.current === page) return;
    previous.current = page;
    // O Next.js mantém escondidas as páginas visitadas, com os títulos delas.
    const headings = document.querySelectorAll<HTMLElement>("h1");
    [...headings]
      .find((heading) => heading.checkVisibility())
      ?.focus({ preventScroll: true });
  }, [page]);

  return null;
}
