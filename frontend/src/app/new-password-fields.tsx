"use client";

import { useId, useState, type ReactNode, type RefObject } from "react";
import { passwordRules } from "@/lib/sign-up-rules";

type NewPassword = ReturnType<typeof useNewPassword>;

type InputRef = RefObject<HTMLInputElement | null>;

/** O que foi digitado em NewPasswordFields, para o formulário poder conferir. */
export function useNewPassword(
  passwordRef: InputRef,
  repeatRef: InputRef,
  /** Na recuperação, a página não sabe o e-mail. */
  knowsEmail = true,
) {
  const emptyRules = () => passwordRules("", knowsEmail ? "" : undefined);
  // Guarda só os resultados, e não a senha: a página pode continuar na memória.
  const [rules, setRules] = useState(emptyRules);
  const [repeat, setRepeat] = useState<"empty" | "equal" | "different">("empty");
  const [passwordWarning, setPasswordWarning] = useState(false);
  const [repeatWarning, setRepeatWarning] = useState(false);
  const [passwordTyped, setPasswordTyped] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const missing = rules.filter(({ met }) => !met);

  return {
    rules,
    missing,
    repeat,
    passwordWarning,
    repeatWarning,
    setRepeatWarning,
    passwordTyped,
    setPasswordTyped,
    showPassword,
    setShowPassword,
    /** A API devolve o campo vazio: qualquer regra cumprida é de outra senha. */
    started: missing.length < rules.length,
    complete: missing.length === 0 && repeat === "equal",

    read(email?: string) {
      const password = passwordRef.current?.value ?? "";
      const repeated = repeatRef.current?.value;
      const newRules = passwordRules(password, email);
      setRules(newRules);
      if (newRules.every(({ met }) => met)) setPasswordWarning(false);
      if (!repeated) setRepeat("empty");
      else setRepeat(repeated === password ? "equal" : "different");
      if (!repeated || repeated === password) setRepeatWarning(false);
    },

    clear() {
      setShowPassword(false);
      setRules(emptyRules());
      setRepeat("empty");
      setPasswordWarning(false);
      setRepeatWarning(false);
      setPasswordTyped(false);
    },

    /** O foco vem antes: sair de um campo também mexe nos avisos. */
    showWhatIsMissing() {
      if (missing.length > 0) {
        passwordRef.current?.focus();
        setPasswordWarning(true);
      } else {
        repeatRef.current?.focus();
        setRepeatWarning(true);
      }
    },
  };
}

type NewPasswordFieldsProps = {
  state: NewPassword;
  passwordRef: InputRef;
  repeatRef: InputRef;
  name: string;
  /** "Senha" vira também "Mostrar senha" e "Repetir senha". */
  label: string;
  hint: string;
  /** O id do erro, quando a API recusou esta senha. */
  errorId?: string;
  className: string;
  /** A recusa da API, junto do campo. */
  children?: ReactNode;
};

/** A senha nova, com as regras, e a repetição dela. */
export function NewPasswordFields({
  state,
  passwordRef,
  repeatRef,
  name,
  label,
  hint,
  errorId,
  className,
  children,
}: NewPasswordFieldsProps) {
  const id = useId();
  const { rules, missing, repeat, repeatWarning, showPassword } = state;
  const rulesMet = rules.length - missing.length;
  const checkRepeat = () => state.setRepeatWarning(repeat === "different");
  const inputProps = {
    ...passwordInputProps(showPassword, "new-password"),
    className,
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-senha`} className="font-medium">
          {label}
        </label>
        <input
          ref={passwordRef}
          id={`${id}-senha`}
          name={name}
          {...inputProps}
          onInput={() => state.setPasswordTyped(true)}
          onBlur={checkRepeat}
          aria-invalid={Boolean(errorId) || state.passwordWarning || undefined}
          aria-describedby={[
            state.passwordWarning && `${id}-aviso`,
            errorId,
            `${id}-dica`,
            // Só o texto das regras: se mudasse a cada letra, o leitor de
            // tela leria a lista inteira de novo.
            ...rules.map((_, index) => `${id}-regra-${index}`),
          ]
            .filter(Boolean)
            .join(" ")}
        />
        <p
          id={`${id}-aviso`}
          role="status"
          className="text-sm text-red-700 empty:sr-only dark:text-red-400"
        >
          {state.passwordWarning &&
            "Digite uma senha que cumpra todas as regras abaixo"}
        </p>
        {children}
        <label className="flex items-center gap-2 self-start py-1 text-sm">
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(event) => state.setShowPassword(event.target.checked)}
            className="size-4"
          />
          Mostrar {label.toLowerCase()}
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
                <span className="sr-only">{met ? ": cumprida" : ": falta"}</span>
              </span>
            </li>
          ))}
        </ul>
        <p role="status" className="sr-only">
          {(state.passwordTyped || rulesMet > 0) &&
            `${rulesMet} de ${rules.length} regras da senha cumpridas.${
              missing.length > 0
                ? ` Falta: ${missing.map(({ short }) => short).join(", ")}`
                : ""
            }`}
        </p>
        <p id={`${id}-dica`} className="text-sm text-zinc-600 dark:text-zinc-400">
          {hint}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-repetir`} className="font-medium">
          Repetir {label.toLowerCase()}
        </label>
        {/* Sem "name": a repetição não sai do navegador. */}
        <input
          ref={repeatRef}
          id={`${id}-repetir`}
          {...inputProps}
          onInput={() => {
            // Começou a repetir: o aviso de que faltava digitar já não vale.
            if (repeat === "empty") state.setRepeatWarning(false);
          }}
          onBlur={checkRepeat}
          aria-invalid={repeatWarning || undefined}
          aria-describedby={repeatWarning ? `${id}-repetir-aviso` : undefined}
        />
        {/* Altura fixa: o aviso aparece ao sair do campo e, se empurrasse a
            página, o clique que tirou o foco erraria o alvo. */}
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
    </>
  );
}

export function passwordInputProps(
  visible: boolean,
  autoComplete: "new-password" | "current-password",
) {
  return {
    type: visible ? "text" : "password",
    // Visível, a senha é um texto comum: o navegador a gravaria no disco para
    // restaurar a aba, e o corretor poderia enviá-la.
    autoComplete: visible ? "off" : autoComplete,
    autoCapitalize: "none",
    spellCheck: false,
    required: true,
  };
}
