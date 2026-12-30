import type { Metadata } from "next";
import Link from "next/link";
import { signInAction } from "../actions";
import { AuthForm } from "../auth-form";
import { DiscardPages } from "../discard-pages";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-10 sm:py-16">
      <DiscardPages />
      <h1 tabIndex={-1} className="text-2xl font-semibold">
        Entrar no linkurto
      </h1>
      <AuthForm
        action={signInAction}
        button="Entrar"
        pendingButton="Entrando…"
      />
      <Link
        href="/esqueci-a-senha"
        className="self-start font-medium text-blue-700 underline underline-offset-4 dark:text-blue-400"
      >
        Esqueci a senha
      </Link>
      <p className="text-zinc-600 dark:text-zinc-400">
        Ainda não tem conta?{" "}
        <Link
          href="/criar-conta"
          className="font-medium text-blue-700 underline underline-offset-4 dark:text-blue-400"
        >
          Criar conta
        </Link>
      </p>
    </main>
  );
}
