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
  const path = usePathname();
  if (wideScreens.includes(path)) return <FooterLinks width="max-w-6xl px-5" />;
  if (path === "/" || path === "/conta" || path.startsWith("/links/"))
    return <FooterLinks />;
  return <FooterLinks width="max-w-2xl px-4" />;
}

/** Sem a largura, usa a das estatísticas: só nelas o build não sabe o endereço. */
export function FooterLinks({ width = "max-w-4xl px-5" }) {
  return (
    <footer
      className={`mx-auto mt-auto flex w-full flex-wrap gap-x-4 gap-y-2 py-6 text-sm ${width}`}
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
