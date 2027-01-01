import type { Metadata } from "next";
import Link from "next/link";
import { signUpAction } from "../actions";
import { AuthForm } from "../auth-form";
import { AuthScreen } from "../auth-screen";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <AuthScreen>
      <h1 tabIndex={-1} className="title">
        Criar conta no linkurto
      </h1>
      <AuthForm
        action={signUpAction}
        button="Criar conta"
        pendingButton="Criando…"
        passwordHint="Pode ter espaços."
        isSignUp
      />
      <p className="text-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className="link">
          Entrar
        </Link>
      </p>
    </AuthScreen>
  );
}
