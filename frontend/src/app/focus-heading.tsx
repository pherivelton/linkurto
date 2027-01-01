"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Ao trocar de página, leva o foco para o título da nova. "after" é outra página
 * da mesma lista; os outros parâmetros, como o período, não tiram o foco do lugar.
 * Na página inicial, o título da lista é outro, depois do formulário.
 */
export function FocusHeading() {
  const path = usePathname();
  const page = `${path}?${useSearchParams().get("after") ?? ""}`;
  const previous = useRef(page);

  useEffect(() => {
    // Na primeira página, o foco já começa no lugar certo.
    if (previous.current === page) return;
    const sameList = previous.current.startsWith(`${path}?`);
    previous.current = page;
    // O Next.js mantém escondidas as páginas visitadas, com os títulos delas.
    const headings = document.querySelectorAll<HTMLElement>(
      sameList ? "h1, #seus-links" : "h1",
    );
    const heading = [...headings].findLast((heading) =>
      heading.checkVisibility(),
    );
    // O h1 já fica no alto da tela. O da lista pode estar fora dela.
    heading?.focus({ preventScroll: heading.matches("h1") });
  }, [page, path]);

  return null;
}
