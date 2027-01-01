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
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-email`} className="font-semibold">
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
          className="field"
        />
      </div>
      {error && (
        <p id={`${id}-erro`} role="alert" className="notice-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={pending}
        className="button-primary"
      >
        {pending ? "Enviando…" : "Enviar link"}
      </button>
      {/* Igual com ou sem conta, para não revelar quem tem. */}
      <p role="status" className="notice-success empty:sr-only">
        {!hidden &&
          state.sent &&
          `Se ${state.email} tiver uma conta, você vai receber um e-mail com o link para criar outra senha. Ele vale por 1 hora. Se não chegar, olhe o spam.`}
      </p>
    </form>
  );
}
