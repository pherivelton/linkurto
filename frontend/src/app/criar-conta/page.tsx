import type { Metadata } from "next";
import Link from "next/link";
import { signUpAction } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-10 sm:py-16">
      <h1 tabIndex={-1} className="text-2xl font-semibold">
        Criar conta no linkurto
      </h1>
      <AuthForm
        action={signUpAction}
        button="Criar conta"
        pendingButton="Criando…"
        passwordAutoComplete="new-password"
        passwordHint="De 12 a 128 caracteres, com letra maiúscula, letra minúscula e um caractere especial, como ! ou @. Pode ter espaços. Não use partes do seu e-mail. Guarde bem: ainda não dá para recuperar a senha."
      />
      <p className="text-zinc-600 dark:text-zinc-400">
        Já tem conta?{" "}
        <Link
          href="/entrar"
          className="font-medium text-blue-700 underline underline-offset-4 dark:text-blue-400"
        >
          Entrar
        </Link>
      </p>
    </main>
  );
}
