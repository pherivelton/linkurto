import { Suspense } from "react";
import { AccountBar } from "./account-bar";
import { LogoSymbol } from "./chain";
import { CreateLinkForm } from "./create-link-form";
import { DeleteLinkDialog } from "./delete-link";
import { EditLinkDialog } from "./edit-link";
import { LinkList } from "./link-list";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-5 pt-5 pb-8">
      <header className="flex flex-col gap-2">
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1
            tabIndex={-1}
            className="flex flex-wrap items-center gap-2.5 text-xl font-extrabold outline-none"
          >
            <LogoSymbol />
            linkurto
          </h1>
          <div className="flex min-w-0 items-center gap-3 text-sm">
            <Suspense>
              <AccountBar />
            </Suspense>
          </div>
        </div>
        <p className="text-muted">
          Encurte links longos e veja quantas vezes foram abertos.
        </p>
      </header>

      <CreateLinkForm />

      <section aria-labelledby="seus-links" className="flex flex-col gap-3">
        <h2
          id="seus-links"
          tabIndex={-1}
          className="text-xl font-bold outline-none"
        >
          Seus links
        </h2>
        <EditLinkDialog>
          <DeleteLinkDialog>
            <Suspense
              fallback={
                <p className="py-4 text-muted">Carregando links…</p>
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
