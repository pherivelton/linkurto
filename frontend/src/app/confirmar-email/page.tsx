import type { Metadata } from "next";
import Link from "next/link";
import { AuthScreen } from "../auth-screen";
import { ConfirmEmail } from "./confirm-email";

export const metadata: Metadata = { title: "Confirmar e-mail" };

export default function ConfirmEmailPage() {
  return (
    <AuthScreen>
      <h1 tabIndex={-1} className="title">
        Confirmar e-mail
      </h1>
      <ConfirmEmail />
      <p className="text-[0.9375rem] text-muted">
        O link vale por 24 horas e funciona uma vez só. Se ele não servir mais,{" "}
        <Link href="/criar-conta" className="link">
          crie a conta de novo
        </Link>{" "}
        para receber outro. Se a senha não for aceita,{" "}
        <Link href="/esqueci-a-senha" className="link">
          crie outra senha
        </Link>
        , o que também confirma o e-mail. Se você já confirmou o e-mail, é só{" "}
        <Link href="/entrar" className="link">
          entrar
        </Link>
        .
      </p>
    </AuthScreen>
  );
}
