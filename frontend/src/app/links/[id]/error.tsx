"use client";

import { LoadError } from "../../load-error";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <LoadError
      title="Não foi possível carregar as estatísticas"
      retry={retry}
      focusSelector="h1"
    />
  );
}
