"use client";

import {
  useActionState,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useState,
} from "react";
import { forgotPasswordAction } from "../actions";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, {
    email: "",
  });
  // O Next.js guarda a página de quem sai dela. Na volta, o aviso antigo
  // pareceria o de um pedido novo.
  const [seen, setSeen] = useState<typeof state>();
  const forget = useEffectEvent(() => setSeen(state));
  useLayoutEffect(() => () => forget(), []);
  const hidden = pending || seen === state;
  const id = useId();
  const error = hidden ? undefined : state.error;
  const refused = Boolean(error && state.invalidFields?.includes("email"));

  return (
    <form
      action={formAction}
      // Sem os balões do navegador: as mensagens são as da tela e as da API.
      noValidate
      onSubmit={(event) => {
        if (pending) event.preventDefault();
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-email`} className="font-medium">
          E-mail
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-invalid={refused || undefined}
          aria-describedby={refused ? `${id}-erro` : undefined}
          className="rounded-lg border border-zinc-500 bg-transparent px-3 py-2"
        />
      </div>
      {error && (
        <p
          id={`${id}-erro`}
          role="alert"
          className="text-sm text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={pending}
        className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 aria-disabled:opacity-60"
      >
        {pending ? "Enviando…" : "Enviar link"}
      </button>
      {/* Igual com ou sem conta, para não revelar quem tem. */}
      <p role="status" className="break-words empty:sr-only">
        {!hidden &&
          state.sent &&
          `Se ${state.email} tiver uma conta, você vai receber um e-mail com o link para criar outra senha. Ele vale por 1 hora. Se não chegar, olhe o spam.`}
      </p>
    </form>
  );
}
