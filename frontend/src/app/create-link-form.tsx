"use client";

import { useActionState } from "react";
import { createLinkAction } from "./actions";

export function CreateLinkForm() {
  const [state, formAction, pending] = useActionState(createLinkAction, {
    url: "",
  });

  return (
    <form
      action={formAction}
      // Impede criar dois links com um clique duplo. O botão não usa
      // "disabled" porque isso tiraria o foco de quem navega pelo teclado.
      onSubmit={(event) => {
        if (pending) event.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      <label htmlFor="url" className="font-medium">
        URL para encurtar
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        {/* Não usa type="url": quem valida é a API, com a mensagem dela. */}
        <input
          id="url"
          name="url"
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          placeholder="https://exemplo.com/um-endereco-bem-longo"
          defaultValue={state.url}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "url-erro" : undefined}
          className="min-w-0 flex-1 rounded-lg border border-zinc-500 bg-transparent px-3 py-2 placeholder:text-zinc-500 aria-invalid:border-red-600 dark:placeholder:text-zinc-400 dark:aria-invalid:border-red-400"
        />
        <button
          type="submit"
          aria-disabled={pending}
          className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 aria-disabled:opacity-60"
        >
          {pending ? "Encurtando…" : "Encurtar"}
        </button>
      </div>
      {/* Some durante o envio: um erro igual ao anterior volta a ser anunciado. */}
      {!pending && state.error && (
        <p
          id="url-erro"
          role="alert"
          className="text-sm text-red-700 dark:text-red-400"
        >
          {state.error}
        </p>
      )}
      {/* Sempre na página, para o leitor de tela perceber a mudança. */}
      <p
        role="status"
        className="text-sm break-all text-green-800 empty:sr-only dark:text-green-400"
      >
        {state.created && `Link criado: ${state.created}`}
      </p>
    </form>
  );
}
