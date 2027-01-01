import type { Metadata } from "next";
import { AuthScreen } from "../auth-screen";
import { ResetPassword } from "./reset-password";

export const metadata: Metadata = { title: "Criar outra senha" };

export default function ResetPasswordPage() {
  return (
    <AuthScreen>
      <h1 tabIndex={-1} className="title">
        Criar outra senha
      </h1>
      <ResetPassword />
    </AuthScreen>
  );
}
