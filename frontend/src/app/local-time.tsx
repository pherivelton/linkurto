"use client";

import { useSyncExternalStore } from "react";

const OPTIONS = { dateStyle: "short", timeStyle: "short" } as const;

// O servidor não sabe o fuso da pessoa, então a página chega com este e o
// navegador troca pelo dela, sem conflito entre os dois textos.
const serverFormat = new Intl.DateTimeFormat("pt-BR", {
  ...OPTIONS,
  timeZone: "America/Sao_Paulo",
});

/** Data e hora no fuso do computador da pessoa. */
export function LocalTime({ date }: { date: string }) {
  const text = useSyncExternalStore(
    subscribe,
    () => new Date(date).toLocaleString("pt-BR", OPTIONS),
    () => serverFormat.format(new Date(date)),
  );
  return <time dateTime={date}>{text}</time>;
}

// O fuso não muda com a página aberta: não há o que acompanhar.
function subscribe() {
  return () => {};
}
