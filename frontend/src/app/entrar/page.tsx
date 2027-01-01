import type { Metadata } from "next";
import Link from "next/link";
import { signInAction } from "../actions";
import { AuthForm } from "../auth-form";
import { Chain, LogoSymbol } from "../chain";
import { DiscardPages } from "../discard-pages";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-2.5 p-5 text-xl font-extrabold">
        <LogoSymbol />
        linkurto
      </header>
      {/* Com a letra muito grande, as colunas não cabem lado a lado, e o
          formulário sobe. */}
      <main className="mx-auto flex w-full max-w-6xl grow flex-col gap-10 px-5 pt-2 pb-8 wide:flex-row wide:flex-wrap-reverse wide:items-center wide:gap-20">
        <DiscardPages />
        <div className="mx-auto flex w-full max-w-108 flex-col gap-5 wide:order-2 wide:m-0 wide:flex-[0_1_27rem] wide:rounded-2xl wide:border wide:border-line wide:p-9">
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
        </div>
        <div className="mx-auto w-full max-w-108 wide:m-0 wide:max-w-none wide:flex-[1_1_24rem]">
          <p className="text-2xl leading-tight font-bold text-balance wide:text-5xl wide:leading-[1.12] wide:tracking-[-0.01em]">
            Encurte links longos e veja quantas vezes foram abertos.
          </p>
          <Chain className="mt-6 w-full max-w-80 wide:mt-10 wide:max-w-136" />
        </div>
      </main>
    </>
  );
}
