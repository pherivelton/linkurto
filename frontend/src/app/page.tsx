import { Suspense } from "react";
import { CreateLinkForm } from "./create-link-form";
import { DeleteLinkDialog } from "./delete-link";
import { LinkList } from "./link-list";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 py-10 sm:py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">linkurto</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Encurte links longos e veja quantas vezes foram abertos.
        </p>
      </header>

      <CreateLinkForm />

      <section aria-labelledby="seus-links" className="flex flex-col gap-2">
        <h2 id="seus-links" tabIndex={-1} className="text-lg font-semibold">
          Seus links
        </h2>
        <DeleteLinkDialog>
          <Suspense
            fallback={
              <p className="py-4 text-zinc-600 dark:text-zinc-400">
                Carregando links…
              </p>
            }
          >
            <LinkList />
          </Suspense>
        </DeleteLinkDialog>
      </section>
    </main>
  );
}
