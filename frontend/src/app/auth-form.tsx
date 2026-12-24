"use client";

import { useActionState, useId, useLayoutEffect, useRef, useState } from "react";
import { isValidEmail, passwordRules } from "@/lib/sign-up-rules";
import type { AuthState } from "./actions";

type AuthFormProps = {
  action: (previous: AuthState, formData: FormData) => Promise<AuthState>;
  button: string;
  pendingButton: string;
  /** Para o gerenciador de senhas saber se sugere uma nova ou a guardada. */
  passwordAutoComplete: "new-password" | "current-password";
  passwordHint?: string;
  /** No cadastro: mostra as regras, pede a senha duas vezes e só então libera. */
  isSignUp?: boolean;
};

export function AuthForm({
  action,
  button,
  pendingButton,
  passwordAutoComplete,
  passwordHint,
  isSignUp = false,
}: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, { email: "" });
  // O Next.js mantém a página anterior escondida; ids fixos se repetiriam.
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [typedEmail, setTypedEmail] = useState("");
  // Guarda só os resultados, e não a senha: a página pode continuar na memória.
  const [rules, setRules] = useState(isSignUp ? passwordRules("", "") : []);
  const [repeat, setRepeat] = useState<"empty" | "equal" | "different">("empty");
  const [emailWarning, setEmailWarning] = useState(false);
  const [passwordWarning, setPasswordWarning] = useState(false);
  const [repeatWarning, setRepeatWarning] = useState(false);
  const [passwordTyped, setPasswordTyped] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function readFields() {
    if (!isSignUp || !formRef.current) return;
    const data = new FormData(formRef.current);
    const email = String(data.get("email"));
    const password = String(data.get("password"));
    const repeated = repeatRef.current?.value;
    setTypedEmail(email);
    const newRules = passwordRules(password, email);
    setRules(newRules);
    if (!email || isValidEmail(email)) setEmailWarning(false);
    if (newRules.every(({ met }) => met)) setPasswordWarning(false);
    if (!repeated) setRepeat("empty");
    else setRepeat(repeated === password ? "equal" : "different");
    if (!repeated || repeated === password) setRepeatWarning(false);
    setLoaded(true);
  }

  // Pega o que foi digitado antes de a página carregar e, depois de um erro, a
  // senha que voltou vazia.
  useLayoutEffect(readFields, [state, isSignUp]);

  // O Next.js e o navegador guardam a página de quem sai dela. Sem isto, a
  // próxima pessoa no computador poderia voltar e ver a senha.
  useLayoutEffect(() => {
    const fields = [passwordRef.current, repeatRef.current];
    function clearPasswords() {
      for (const field of fields) if (field) field.value = "";
      setShowPassword(false);
      setRules((current) => (current.length ? passwordRules("", "") : current));
      setRepeat("empty");
    }
    window.addEventListener("pagehide", clearPasswords);
    return () => {
      window.removeEventListener("pagehide", clearPasswords);
      clearPasswords();
    };
  }, []);

  const emailValid = isValidEmail(typedEmail);
  const missing = rules.filter(({ met }) => !met);
  const rulesMet = rules.length - missing.length;

  const isRefused = (field: string) =>
    !pending && Boolean(state.invalidFields?.includes(field));
  // No cadastro, a recusa da API deixa de valer quando a pessoa muda o campo. A
  // senha volta vazia, então qualquer regra cumprida é de uma senha nova.
  const emailRefused =
    isRefused("email") && (!isSignUp || typedEmail === state.email);
  const passwordRefused =
    isRefused("password") && (!isSignUp || rulesMet === 0);
  // Só some o aviso que era de um campo; "Muitas tentativas" não é de nenhum.
  const outdated =
    (isRefused("email") || isRefused("password")) &&
    !emailRefused &&
    !passwordRefused;
  const error = pending || outdated ? undefined : state.error;
  const errorId = error && `${id}-erro`;
  const inputClassName =
    "rounded-lg border border-zinc-500 bg-transparent px-3 py-2";

  const incomplete =
    isSignUp && !(emailValid && missing.length === 0 && repeat === "equal");
  const checkRepeat = () => setRepeatWarning(repeat === "different");

  /** Leva ao primeiro campo que falta. O foco vem antes: sair de um campo também mexe nos avisos. */
  function showWhatIsMissing() {
    if (!emailValid) {
      emailRef.current?.focus();
      setEmailWarning(true);
    } else if (missing.length > 0) {
      passwordRef.current?.focus();
      setPasswordWarning(true);
    } else {
      repeatRef.current?.focus();
      setRepeatWarning(true);
    }
  }

  const passwordProps = {
    type: showPassword ? "text" : "password",
    // Visível, a senha é um texto comum: o navegador a gravaria no disco para
    // restaurar a aba, e o corretor poderia enviá-la.
    autoComplete: showPassword ? "off" : passwordAutoComplete,
    autoCapitalize: "none",
    spellCheck: false,
    required: true,
    className: inputClassName,
  };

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
        else setShowPassword(false);
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-email`} className="font-medium">
          E-mail
        </label>
        <input
          ref={emailRef}
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          onBlur={
            isSignUp
              ? () => setEmailWarning(typedEmail !== "" && !emailValid)
              : undefined
          }
          aria-invalid={emailRefused || emailWarning || undefined}
          aria-describedby={
            [emailWarning && `${id}-email-aviso`, emailRefused && errorId]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={inputClassName}
        />
        {isSignUp && (
          // Altura fixa: o aviso aparece ao sair do campo e, se empurrasse a
          // página, o clique que tirou o foco erraria o alvo.
          <p
            id={`${id}-email-aviso`}
            role="status"
            className={`min-h-5 text-sm ${emailWarning ? "text-red-700 dark:text-red-400" : "text-green-800 dark:text-green-400"}`}
          >
            {emailWarning && "E-mail inválido. Ex.: nome@exemplo.com"}
            {emailValid && !emailRefused && (
              <>
                <span aria-hidden="true">✓ </span>E-mail válido
              </>
            )}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-senha`} className="font-medium">
          Senha
        </label>
        <input
          ref={passwordRef}
          id={`${id}-senha`}
          name="password"
          {...passwordProps}
          onInput={() => setPasswordTyped(true)}
          onBlur={checkRepeat}
          aria-invalid={passwordRefused || passwordWarning || undefined}
          aria-describedby={
            [
              passwordHint && `${id}-dica`,
              // Só o texto das regras: se mudasse a cada letra, o leitor de
              // tela leria a lista inteira de novo.
              ...rules.map((_, index) => `${id}-regra-${index}`),
              passwordRefused && errorId,
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
        />
        {isSignUp && (
          <>
            <label className="flex items-center gap-2 self-start py-1 text-sm">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
                className="size-4"
              />
              Mostrar senha
            </label>
            <ul className="flex flex-col gap-1 text-sm">
              {rules.map(({ label, met }, index) => (
                <li
                  key={label}
                  className={`flex gap-2 ${met ? "text-green-800 dark:text-green-400" : "text-zinc-600 dark:text-zinc-400"}`}
                >
                  <span aria-hidden="true">{met ? "✓" : "○"}</span>
                  <span>
                    <span id={`${id}-regra-${index}`}>{label}</span>
                    <span className="sr-only">
                      {met ? ": cumprida" : ": falta"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <p role="status" className="sr-only">
              {(passwordTyped || rulesMet > 0) &&
                `${rulesMet} de ${rules.length} regras da senha cumpridas.${
                  missing.length > 0
                    ? ` Falta: ${missing.map(({ short }) => short).join(", ")}`
                    : ""
                }`}
            </p>
          </>
        )}
        {passwordHint && (
          <p
            id={`${id}-dica`}
            className="text-sm text-zinc-600 dark:text-zinc-400"
          >
            {passwordHint}
          </p>
        )}
      </div>
      {isSignUp && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-repetir`} className="font-medium">
            Repetir senha
          </label>
          {/* Sem "name": a repetição não sai do navegador. */}
          <input
            ref={repeatRef}
            id={`${id}-repetir`}
            {...passwordProps}
            onInput={() => {
              // Começou a repetir: o aviso de que faltava digitar já não vale.
              if (repeat === "empty") setRepeatWarning(false);
            }}
            onBlur={checkRepeat}
            aria-invalid={repeatWarning || undefined}
            aria-describedby={repeatWarning ? `${id}-repetir-aviso` : undefined}
          />
          <p
            id={`${id}-repetir-aviso`}
            role="status"
            className={`min-h-5 text-sm ${repeatWarning ? "text-red-700 dark:text-red-400" : "text-green-800 dark:text-green-400"}`}
          >
            {repeatWarning &&
              (repeat === "empty"
                ? "Digite a senha de novo"
                : "As senhas não são iguais")}
            {repeat === "equal" && (
              <>
                <span aria-hidden="true">✓ </span>As senhas são iguais
              </>
            )}
          </p>
        </div>
      )}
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
        // Antes de a página carregar, só o "disabled" impede o envio. Depois não
        // serve: tiraria o foco e não deixaria mostrar o que falta.
        disabled={isSignUp && !loaded}
        aria-disabled={pending || incomplete}
        className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 aria-disabled:opacity-60"
      >
        {pending ? pendingButton : button}
      </button>
    </form>
  );
}
