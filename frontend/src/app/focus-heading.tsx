"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Ao trocar de página, leva o foco para o título da nova. */
export function FocusHeading() {
  const pathname = usePathname();
  const previous = useRef(pathname);

  useEffect(() => {
    // Na primeira página, o foco já começa no lugar certo.
    if (previous.current === pathname) return;
    previous.current = pathname;
    // O Next.js mantém escondidas as páginas visitadas, com os títulos delas.
    const headings = document.querySelectorAll<HTMLElement>("h1");
    [...headings]
      .find((heading) => heading.checkVisibility())
      ?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
