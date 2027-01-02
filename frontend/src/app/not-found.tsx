import type { Metadata } from "next";
import { BackLink } from "./back-link";

export const metadata: Metadata = { title: "Página não encontrada" };

/** Qualquer endereço que não existe no site. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pt-5 pb-8">
      <BackLink />
      <div className="flex flex-col gap-4">
        <h1 tabIndex={-1} className="title hyphens-auto">
          Página não encontrada
        </h1>
        <p className="text-muted">Confira se o endereço está certo.</p>
      </div>
    </main>
  );
}
