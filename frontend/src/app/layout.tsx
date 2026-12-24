import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { FocusHeading } from "./focus-heading";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "linkurto", template: "%s · linkurto" },
  description: "Encurtador de links",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <FocusHeading />
        {children}
      </body>
    </html>
  );
}
