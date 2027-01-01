import { Suspense } from "react";
import { AccountBar } from "./account-bar";
import { CreateLinkForm } from "./create-link-form";
import { DeleteLinkDialog } from "./delete-link";
import { EditLinkDialog } from "./edit-link";
import { LinkList } from "./link-list";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 py-10 sm:py-16">
      <header className="flex flex-col gap-2">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
            linkurto
          </h1>
          <div className="flex min-w-0 items-center gap-3 text-sm">
            <Suspense>
              <AccountBar />
            </Suspense>
          </div>
        </div>
        <p className="text-zinc-600 dark:text-zinc-400">
          Encurte links longos e veja quantas vezes foram abertos.
        </p>
      </header>

      <CreateLinkForm />

      <section aria-labelledby="seus-links" className="flex flex-col gap-2">
        <h2 id="seus-links" tabIndex={-1} className="text-lg font-semibold">
          Seus links
        </h2>
        <EditLinkDialog>
          <DeleteLinkDialog>
            <Suspense
              fallback={
                <p className="py-4 text-zinc-600 dark:text-zinc-400">
                  Carregando links…
                </p>
              }
            >
              <LinkList searchParams={searchParams} />
            </Suspense>
          </DeleteLinkDialog>
        </EditLinkDialog>
      </section>
    </main>
  );
}
