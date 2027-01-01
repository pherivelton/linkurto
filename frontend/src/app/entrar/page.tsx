import type { Metadata } from "next";
import Link from "next/link";
import { signInAction } from "../actions";
import { AuthForm } from "../auth-form";
import { AuthScreen } from "../auth-screen";
import { DiscardPages } from "../discard-pages";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return (
    <AuthScreen animated>
      <DiscardPages />
      <h1 tabIndex={-1} className="title">
        Entrar no linkurto
      </h1>
      <AuthForm
        action={signInAction}
        button="Entrar"
        pendingButton="Entrando…"
      />
      <div className="flex flex-col items-start gap-3 text-muted">
        <Link href="/esqueci-a-senha" className="link">
          Esqueci a senha
        </Link>
        <p>
          Ainda não tem conta?{" "}
          <Link href="/criar-conta" className="link">
            Criar conta
          </Link>
        </p>
      </div>
    </AuthScreen>
  );
}
