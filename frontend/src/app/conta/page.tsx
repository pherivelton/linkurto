import type { Metadata } from "next";
import { Suspense } from "react";
import { getAccount } from "@/lib/api";
import { BackLink } from "../back-link";
import { ChangePasswordForm } from "./change-password-form";
import { DeleteAccount } from "./delete-account";

export const metadata: Metadata = { title: "Minha conta" };

export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 pt-5 pb-8">
      <header className="flex flex-col gap-6">
        <BackLink />
        <h1 tabIndex={-1} className="title">
          Minha conta
        </h1>
      </header>
      <Suspense fallback={<p className="text-muted">Carregando conta…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  const { email } = await getAccount();
  return (
    <>
      <p className="break-all">{email}</p>
      <section className="mt-4 flex max-w-sm flex-col gap-4">
        <h2 className="text-xl font-bold">Trocar a senha</h2>
        <ChangePasswordForm email={email} />
      </section>
      <section className="mt-4 flex flex-col gap-4">
        <h2 className="text-xl font-bold">Excluir a conta</h2>
        <p className="text-muted">
          Apaga a conta e os seus links, que param de funcionar. Um link
          desativado por abuso continua guardado, sem ligação com a conta.
        </p>
        <DeleteAccount />
      </section>
    </>
  );
}
