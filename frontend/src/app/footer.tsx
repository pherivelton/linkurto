"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** As telas com duas colunas. */
const wideScreens = [
  "/entrar",
  "/criar-conta",
  "/confirmar-email",
  "/esqueci-a-senha",
  "/nova-senha",
];

/** Segue a largura da tela em que está. */
export function Footer() {
  return <FooterLinks wide={wideScreens.includes(usePathname())} />;
}

export function FooterLinks({ wide = false }) {
  return (
    <footer
      className={`mx-auto mt-auto flex w-full flex-wrap gap-x-4 gap-y-2 py-6 text-sm ${wide ? "max-w-6xl px-5" : "max-w-2xl px-4"}`}
    >
      <Link href="/denunciar" className="link font-normal text-muted">
        Denunciar um link
      </Link>
      <Link href="/privacidade" className="link font-normal text-muted">
        Privacidade
      </Link>
    </footer>
  );
}
