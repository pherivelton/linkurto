import type { Metadata } from "next";
import Link from "next/link";
import { AuthScreen } from "../auth-screen";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Esqueci a senha" };

export default function ForgotPasswordPage() {
  return (
    <AuthScreen>
      <Link href="/entrar" className="link self-start text-[0.9375rem]">
        Voltar para entrar
      </Link>
      <h1 tabIndex={-1} className="title">
        Esqueci a senha
      </h1>
      <p>
        Digite o e-mail da sua conta para receber um link e criar outra senha.
      </p>
      <ForgotPasswordForm />
    </AuthScreen>
  );
}
