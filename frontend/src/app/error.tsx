"use client";

import { LoadError } from "./load-error";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <LoadError
      title="Não foi possível carregar seus links"
      retry={retry}
      focusSelector="#seus-links"
    />
  );
}
