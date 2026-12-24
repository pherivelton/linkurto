"use client";

import { useActionState, useId } from "react";
import type { AuthState } from "./actions";

type AuthFormProps = {
  action: (previous: AuthState, formData: FormData) => Promise<AuthState>;
  button: string;
  pendingButton: string;
  /** Para o gerenciador de senhas saber se sugere uma nova ou a guardada. */
  passwordAutoComplete: "new-password" | "current-password";
  passwordHint?: string;
};

export function AuthForm({
  action,
  button,
  pendingButton,
  passwordAutoComplete,
  passwordHint,
}: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, { email: "" });
  // O Next.js mantém a página anterior escondida; ids fixos se repetiriam.
  const id = useId();
  const error = pending ? undefined : state.error;
  const errorId = error && `${id}-erro`;
  const isInvalid = (field: string) =>
    Boolean(error && state.invalidFields?.includes(field)) || undefined;
  const emailInvalid = isInvalid("email");
  const passwordInvalid = isInvalid("password");
  const inputClassName =
    "rounded-lg border border-zinc-500 bg-transparent px-3 py-2";

  return (
    <form
      action={formAction}
      // Quem valida é a API, com a mensagem dela.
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
          aria-invalid={emailInvalid}
          aria-describedby={emailInvalid && errorId}
          className={inputClassName}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-senha`} className="font-medium">
          Senha
        </label>
        <input
          id={`${id}-senha`}
          name="password"
          type="password"
          autoComplete={passwordAutoComplete}
          required
          aria-invalid={passwordInvalid}
          aria-describedby={
            [passwordHint && `${id}-dica`, passwordInvalid && errorId]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={inputClassName}
        />
        {passwordHint && (
          <p
            id={`${id}-dica`}
            className="text-sm text-zinc-600 dark:text-zinc-400"
          >
            {passwordHint}
          </p>
        )}
      </div>
      {error && (
        <p
          id={errorId}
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
        {pending ? pendingButton : button}
      </button>
    </form>
  );
}
