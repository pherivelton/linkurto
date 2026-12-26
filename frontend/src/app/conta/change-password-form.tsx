"use client";

import {
  useActionState,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { changePasswordAction } from "../actions";
import {
  NewPasswordFields,
  passwordInputProps,
  useNewPassword,
} from "../new-password-fields";
import { useClearOnLeave } from "../use-clear-on-leave";

const inputClassName =
  "rounded-lg border border-zinc-500 bg-transparent px-3 py-2";

/** O e-mail serve só para conferir a regra de não o ter na senha. */
export function ChangePasswordForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState(changePasswordAction, {});
  // O resultado some ao sair da página e ao tentar de novo.
  const [seen, setSeen] = useState<typeof state>();
  const result = pending || seen === state ? {} : state;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const currentRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [currentTyped, setCurrentTyped] = useState(false);
  const [currentWarning, setCurrentWarning] = useState(false);
  const newPassword = useNewPassword(passwordRef, repeatRef);

  function readFields() {
    const typed = Boolean(currentRef.current?.value);
    setCurrentTyped(typed);
    if (typed) setCurrentWarning(false);
    newPassword.read(email);
    setLoaded(true);
  }

  // Pega o que foi digitado antes de a página carregar e, depois do envio, os
  // campos que voltaram vazios.
  const readAgain = useEffectEvent(() => {
    // Senão, o leitor de tela anunciaria "0 de 6 regras" junto com o resultado.
    newPassword.setPasswordTyped(false);
    readFields();
    const [refused] = result.invalidFields ?? [];
    if (refused === "currentPassword") currentRef.current?.focus();
    if (refused === "newPassword") passwordRef.current?.focus();
  });
  useLayoutEffect(() => readAgain(), [state]);

  useClearOnLeave(formRef, () => {
    setSeen(state);
    setCurrentTyped(false);
    setCurrentWarning(false);
    newPassword.clear();
  });

  const incomplete = !currentTyped || !newPassword.complete;
  // Uma recusa deixa de valer quando a pessoa digita outra senha: os campos
  // voltam vazios depois do envio.
  const refused = result.invalidFields?.[0];
  const currentRefused = refused === "currentPassword" && !currentTyped;
  const newRefused = refused === "newPassword" && !newPassword.started;
  const outdated =
    (refused === "currentPassword" && !currentRefused) ||
    (refused === "newPassword" && !newRefused);

  const errorId = `${id}-erro`;
  const error = !outdated && result.error && (
    <p
      id={errorId}
      role="alert"
      className="text-sm text-red-700 dark:text-red-400"
    >
      {result.error}
    </p>
  );

  /** O foco vem antes: sair de um campo também mexe nos avisos. */
  function showWhatIsMissing() {
    setSeen(state);
    if (currentTyped) return newPassword.showWhatIsMissing();
    currentRef.current?.focus();
    setCurrentWarning(true);
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      // Sem os balões do navegador: as mensagens são as da tela e as da API.
      noValidate
      onInput={readFields}
      onSubmit={(event) => {
        if (pending || incomplete) event.preventDefault();
        if (pending) return;
        if (incomplete) showWhatIsMissing();
        // Um campo visível poderia ir para o histórico do navegador.
        else newPassword.setShowPassword(false);
      }}
      className="flex flex-col gap-4"
    >
      {/* Diz ao gerenciador de senhas qual conta atualizar. */}
      <input
        type="email"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-atual`} className="font-medium">
          Senha atual
        </label>
        <input
          ref={currentRef}
          id={`${id}-atual`}
          name="currentPassword"
          {...passwordInputProps(false, "current-password")}
          aria-invalid={currentRefused || currentWarning || undefined}
          aria-describedby={
            currentWarning
              ? `${id}-atual-aviso`
              : currentRefused
                ? errorId
                : undefined
          }
          className={inputClassName}
        />
        <p
          id={`${id}-atual-aviso`}
          role="status"
          className="text-sm text-red-700 empty:sr-only dark:text-red-400"
        >
          {currentWarning && "Digite a senha atual"}
        </p>
        {currentRefused && !currentWarning && error}
      </div>
      <NewPasswordFields
        state={newPassword}
        passwordRef={passwordRef}
        repeatRef={repeatRef}
        name="newPassword"
        label="Senha nova"
        hint="Pode ter espaços. Guarde bem: ainda não dá para recuperar a senha."
        errorId={newRefused ? errorId : undefined}
        className={inputClassName}
      >
        {newRefused && error}
      </NewPasswordFields>
      {!currentRefused && !newRefused && error}
      <button
        type="submit"
        // Antes de a página carregar, só o "disabled" impede o envio. Depois não
        // serve: tiraria o foco e não deixaria mostrar o que falta.
        disabled={!loaded}
        aria-disabled={pending || incomplete}
        className="self-start rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 aria-disabled:opacity-60"
      >
        {pending ? "Trocando…" : "Trocar senha"}
      </button>
      <p
        role="status"
        className="text-sm text-green-800 empty:sr-only dark:text-green-400"
      >
        {result.changed &&
          "Senha trocada. Os outros aparelhos saíram da conta."}
      </p>
    </form>
  );
}
