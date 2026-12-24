"use client";

import { useEffect, useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [message, setMessage] = useState("");

  // Some sozinha, para não haver "Copiado" em dois links ao mesmo tempo.
  useEffect(() => {
    if (message !== "Copiado") return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  async function copy() {
    try {
      // Sem HTTPS fora do localhost, "clipboard" nem existe e cai no catch.
      await navigator.clipboard.writeText(text);
      setMessage("Copiado");
    } catch {
      setMessage("Não foi possível copiar. Selecione o link e copie à mão.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copiar ${text}`}
        className="rounded-lg border border-zinc-400 px-3 py-1 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800"
      >
        Copiar
      </button>
      <span
        role="status"
        className="order-last text-sm text-zinc-700 dark:text-zinc-300"
      >
        {message}
      </span>
    </>
  );
}
