import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLinkDevices, shortUrl, type LinkDevices } from "@/lib/api";
import { clicksLabel } from "@/lib/clicks-label";
import { BackLink } from "../../../back-link";
import { ListPages } from "../../../list-pages";
import { DeviceList } from "./device-list";

export const metadata: Metadata = { title: "Aparelhos" };

type DevicesPageProps = PageProps<"/links/[id]/aparelhos">;

export default function DevicesPage({
  params,
  searchParams,
}: DevicesPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10 sm:py-16">
      {/* O endereço só é conhecido na visita; o espaço evita que a página pule. */}
      <Suspense fallback={<div className="h-5" />}>
        <BackToStats params={params} />
      </Suspense>
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
        Aparelhos
      </h1>
      <Suspense
        fallback={
          <p className="text-zinc-600 dark:text-zinc-400">
            Carregando aparelhos…
          </p>
        }
      >
        <Devices params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function BackToStats({ params }: Pick<DevicesPageProps, "params">) {
  const { id } = await params;
  return <BackLink href={`/links/${id}`}>Voltar para as estatísticas</BackLink>;
}

async function Devices({ params, searchParams }: DevicesPageProps) {
  const { id } = await params;
  // Repetido no endereço, vira uma lista, que a API recusa como texto.
  const after = (await searchParams).after?.toString();
  const result = await getLinkDevices(id, after);
  if (!result) notFound();
  const path = `/links/${id}/aparelhos`;
  const pages = (nextCursor: string | null) => (
    <ListPages
      first={path}
      isFirst={!after}
      next={nextCursor && `${path}?after=${nextCursor}`}
      firstLabel="Ver os mais recentes"
      nextLabel="Próximos aparelhos"
    />
  );
  if ("error" in result) {
    return (
      <>
        <div key="summary">
          {/* Já na página, para a próxima página da lista ser anunciada. */}
          <p key="page" role="status" className="sr-only" />
          {/* Com o after na key, um aviso igual volta a ser anunciado. */}
          <p
            key={`error-${after}`}
            role="alert"
            className="text-red-700 dark:text-red-400"
          >
            {result.error}
          </p>
        </div>
        {pages(null)}
      </>
    );
  }
  const link = result.data;
  const { deviceCount, devices, nextCursor } = link;
  const message = pageMessage(link, after);

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="font-medium break-all">{shortUrl(link.code)}</p>
        <p className="text-sm break-all text-zinc-700 dark:text-zinc-300">
          {link.url}
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {clicksLabel(link.total)} no total
        </p>
      </div>
      <div key="summary" className="flex flex-col gap-1">
        {deviceCount > 0 && (
          <p className="text-lg font-semibold">
            {deviceCount.toLocaleString("pt-BR")}{" "}
            {deviceCount === 1 ? "aparelho" : "aparelhos"} nos últimos 30 dias
          </p>
        )}
        {/* Anuncia a troca de página: o título, que recebe o foco, não muda. */}
        <p
          key="page"
          role="status"
          className="text-sm text-zinc-600 empty:sr-only dark:text-zinc-400"
        >
          {/* Com o after na key, um texto igual volta a ser anunciado. */}
          {message && <span key={after}>{message}</span>}
        </p>
        {deviceCount === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            {link.total === 0
              ? "Nenhum aparelho abriu este link ainda."
              : "Nenhum aparelho para mostrar. Os cliques deste link são de antes deste registro, de mais de 30 dias atrás ou de aparelhos acima do limite de novos por dia."}
          </p>
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            A cidade, o estado e a localização são estimados pelo IP e podem
            estar errados, principalmente no celular ou com VPN. Fonte:{" "}
            <a
              href="https://db-ip.com"
              lang="en"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-blue-700 underline underline-offset-4 dark:text-blue-400"
            >
              IP Geolocation by DB-IP
            </a>
            .
          </p>
        )}
      </div>
      {devices.length > 0 && <DeviceList devices={devices} />}
      {pages(nextCursor)}
    </>
  );
}

/** Vazio quando todos os aparelhos cabem em uma página. */
function pageMessage(
  { deviceCount, devices, nextCursor }: LinkDevices,
  after?: string,
): string {
  if (deviceCount === 0) return "";
  if (!after)
    return nextCursor ? `Aqui estão os ${devices.length} vistos por último.` : "";
  // Os que faltavam foram vistos de novo ou apagados depois da página anterior.
  if (devices.length === 0) return "Não há mais aparelhos nesta página.";
  return "Continuação da lista, com os vistos há mais tempo.";
}
