import type { Metadata } from "next";
import { ResetPassword } from "./reset-password";

export const metadata: Metadata = { title: "Criar outra senha" };

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-10 sm:py-16">
      <h1 tabIndex={-1} className="text-2xl font-semibold">
        Criar outra senha
      </h1>
      <ResetPassword />
    </main>
  );
}
