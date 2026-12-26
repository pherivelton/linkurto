"use client";

import { useEffectEvent, useId, useLayoutEffect, useRef } from "react";
import type { NewPasswordState } from "../actions";
import { NewPasswordFields, useNewPassword } from "../new-password-fields";
import { useClearOnLeave } from "../use-clear-on-leave";

type ResetPasswordFormProps = {
  token: string;
  state: NewPasswordState;
  action: (formData: FormData) => void;
  pending: boolean;
};

export function ResetPasswordForm({
  token,
  state,
  action,
  pending,
}: ResetPasswordFormProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);
  const newPassword = useNewPassword(passwordRef, repeatRef, false);

  // Depois do envio, os campos voltam vazios.
  const readAgain = useEffectEvent(() => {
    // Senão, o leitor de tela anunciaria "0 de 5 regras" junto com o erro.
    newPassword.setPasswordTyped(false);
    newPassword.read();
    if (state.invalidFields?.includes("password")) passwordRef.current?.focus();
  });
  useLayoutEffect(() => readAgain(), [state]);

  useClearOnLeave(formRef, newPassword.clear);

  const refused =
    !pending && Boolean(state.invalidFields?.includes("password"));
  // A recusa deixa de valer quando a pessoa digita outra senha.
  const passwordRefused = refused && !newPassword.started;
  const errorId = `${id}-erro`;
  const error = !pending && (!refused || passwordRefused) && state.error && (
    <p
      id={errorId}
      role="alert"
      className="text-sm text-red-700 dark:text-red-400"
    >
      {state.error}
    </p>
  );

  return (
    <form
      ref={formRef}
      action={action}
      // Sem os balões do navegador: as mensagens são as da tela e as da API.
      noValidate
      onInput={() => newPassword.read()}
      onSubmit={(event) => {
        if (pending || !newPassword.complete) event.preventDefault();
        if (pending) return;
        if (!newPassword.complete) newPassword.showWhatIsMissing();
        // Um campo visível poderia ir para o histórico do navegador.
        else newPassword.setShowPassword(false);
      }}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="token" value={token} />
      <NewPasswordFields
        state={newPassword}
        passwordRef={passwordRef}
        repeatRef={repeatRef}
        name="password"
        label="Senha"
        hint="Não pode ter partes do seu e-mail. Pode ter espaços."
        errorId={passwordRefused ? errorId : undefined}
        className="rounded-lg border border-zinc-500 bg-transparent px-3 py-2"
      >
        {passwordRefused && error}
      </NewPasswordFields>
      {!passwordRefused && error}
      <button
        type="submit"
        aria-disabled={pending || !newPassword.complete}
        className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 aria-disabled:opacity-60"
      >
        {pending ? "Salvando…" : "Salvar senha"}
      </button>
    </form>
  );
}
