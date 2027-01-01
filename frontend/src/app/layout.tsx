import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import { Suspense } from "react";
import { RememberPages } from "./discard-pages";
import { FocusHeading } from "./focus-heading";
import { Footer, FooterLinks } from "./footer";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "linkurto", template: "%s · linkurto" },
  description: "Encurtador de links",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {/* Lê o endereço, que nem toda página conhece no build. */}
        <Suspense>
          <RememberPages />
          <FocusHeading />
        </Suspense>
        {children}
        {/* Nas estatísticas, o build também não conhece o endereço. */}
        <Suspense fallback={<FooterLinks />}>
          <Footer />
        </Suspense>
      </body>
    </html>
  );
}
