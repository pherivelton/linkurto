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
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="url" className="font-semibold">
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
          className="field"
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="codigo" className="font-semibold">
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
            className="field lowercase"
          />
          <p id="codigo-dica" className="text-sm text-muted">
            O final do link: de 3 a 30 letras sem acento, números ou hífens.
            Maiúsculas viram minúsculas.
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="validade" className="font-semibold">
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
            className="field"
          />
          <p id="validade-dica" className="text-sm text-muted">
            No horário do seu computador. Sem ela, o link não expira.
          </p>
        </div>
      </div>
      {error && (
        <p id="criar-erro" role="alert" className="notice-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={pending}
        className="button-primary sm:self-start"
      >
        {pending ? "Encurtando…" : "Encurtar"}
      </button>
      {/* Sempre na página, para o leitor de tela perceber a mudança. */}
      <p role="status" className="notice-success empty:sr-only">
        {state.created && `Link criado: ${state.created}`}
      </p>
    </form>
  );
}
