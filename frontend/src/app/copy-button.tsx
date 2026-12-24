"use client";

import { useEffect, useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [{ message, attempt }, setResult] = useState({
    message: "",
    attempt: 0,
  });

  // Some sozinha, para não haver "Copiado" em dois links ao mesmo tempo.
  useEffect(() => {
    if (message !== "Copiado") return;
    const timer = setTimeout(() => show(""), 4000);
    return () => clearTimeout(timer);
  }, [message, attempt]);

  function show(message: string) {
    setResult(({ attempt }) => ({ message, attempt: attempt + 1 }));
  }

  async function copy() {
    try {
      // Sem HTTPS fora do localhost, "clipboard" nem existe e cai no catch.
      await navigator.clipboard.writeText(text);
      show("Copiado");
    } catch {
      show("Não foi possível copiar. Selecione o link e copie à mão.");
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
        {/* Recriado a cada cópia, para um aviso igual ser anunciado de novo. */}
        <span key={attempt}>{message}</span>
      </span>
    </>
  );
}
