import { BackLink } from "../../back-link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-10 sm:py-16">
      <BackLink />
      {/* Entra no lugar da página já aberta: sem o alert, ninguém ouviria. */}
      <div role="alert" className="flex flex-col gap-4">
        <h1 tabIndex={-1} className="text-2xl font-semibold">
          Link não encontrado
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Ele pode ter sido excluído ou ser de outra conta.
        </p>
      </div>
    </main>
  );
}
