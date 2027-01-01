"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { createLinkAction } from "./actions";

type FormState = {
  /** O que volta para os campos: o que foi digitado, ou nada depois de criar. */
  url?: string;
  code?: string;
  expiresAt?: string;
  error?: string;
  /** Os campos que o erro pede para corrigir. */
  invalidFields?: string[];
  created?: string;
};

// Roda no navegador porque só ele sabe o fuso de quem escolheu a validade.
async function submit(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const url = String(formData.get("url"));
  const code = String(formData.get("code")).toLowerCase();
  const expiresAt = String(formData.get("expiresAt"));
  const result = await createLinkAction({
    url,
    code: code || undefined,
    expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
  });
  return "error" in result ? { url, code, expiresAt, ...result } : result;
}

const INPUT_CLASS_NAME =
  "min-w-0 rounded-lg border border-zinc-500 bg-transparent px-3 py-2 placeholder:text-zinc-500 aria-invalid:border-red-600 dark:scheme-dark dark:placeholder:text-zinc-400 dark:aria-invalid:border-red-400";
const HINT_CLASS_NAME = "text-sm text-zinc-600 dark:text-zinc-400";

export function CreateLinkForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const result = await submit(previous, formData);
      // O link novo aparece na primeira página da lista. Com a API lenta, a pessoa
      // já pode estar em outra tela, e de lá não é para sair.
      if (result.created && location.pathname === "/" && location.search)
        // Sem scroll, que esconderia o aviso "Link criado". O foco, que vai para o
        // título da lista, o traz para a tela.
        router.push("/", { scroll: false });
      return result;
    },
    {},
  );
  // Some durante o envio: um erro igual ao anterior volta a ser anunciado.
  const error = pending ? undefined : state.error;
  const isInvalid = (field: string) =>
    Boolean(error && state.invalidFields?.includes(field)) || undefined;
  const codeInvalid = isInvalid("code");
  const expiresAtInvalid = isInvalid("expiresAt");
  // Um erro que não é de nenhum campo, como a API fora do ar, fica na URL.
  const urlInvalid =
    isInvalid("url") || (error && !state.invalidFields ? true : undefined);

  return (
    <form
      action={formAction}
      // Impede criar dois links com um clique duplo. O botão não usa
      // "disabled" porque isso tiraria o foco de quem navega pelo teclado.
      onSubmit={(event) => {
        if (pending) event.preventDefault();
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="url" className="font-medium">
          URL para encurtar
        </label>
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
          aria-invalid={urlInvalid}
          aria-describedby={urlInvalid && "criar-erro"}
          className={INPUT_CLASS_NAME}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="codigo" className="font-medium">
            Código (opcional)
          </label>
          <input
            id="codigo"
            name="code"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="meu-curso"
            defaultValue={state.code}
            aria-invalid={codeInvalid}
            aria-describedby={`codigo-dica${codeInvalid ? " criar-erro" : ""}`}
            // Mostra já em minúsculas, que é como o código será criado.
            className={`${INPUT_CLASS_NAME} lowercase`}
          />
          <p id="codigo-dica" className={HINT_CLASS_NAME}>
            O final do link: de 3 a 30 letras sem acento, números ou hífens.
            Maiúsculas viram minúsculas.
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="validade" className="font-medium">
            Validade (opcional)
          </label>
          <input
            id="validade"
            name="expiresAt"
            type="datetime-local"
            // Sem limite, o navegador aceita anos com 6 dígitos.
            max="9999-12-30T23:59"
            defaultValue={state.expiresAt}
            aria-invalid={expiresAtInvalid}
            aria-describedby={`validade-dica${expiresAtInvalid ? " criar-erro" : ""}`}
            className={INPUT_CLASS_NAME}
          />
          <p id="validade-dica" className={HINT_CLASS_NAME}>
            No horário do seu computador. Sem ela, o link não expira.
          </p>
        </div>
      </div>
      {error && (
        <p
          id="criar-erro"
          role="alert"
          className="text-sm text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={pending}
        className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 aria-disabled:opacity-60 sm:self-start"
      >
        {pending ? "Encurtando…" : "Encurtar"}
      </button>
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
