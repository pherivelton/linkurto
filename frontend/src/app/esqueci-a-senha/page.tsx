import type { Metadata } from "next";
import { BackLink } from "../back-link";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Esqueci a senha" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-10 sm:py-16">
      <BackLink href="/entrar">Voltar para entrar</BackLink>
      <h1 tabIndex={-1} className="text-2xl font-semibold">
        Esqueci a senha
      </h1>
      <p>
        Digite o e-mail da sua conta para receber um link e criar outra senha.
      </p>
      <ForgotPasswordForm />
    </main>
  );
}
