import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLinkStats, shortUrl, type LinkStats } from "@/lib/api";
import { clicksLabel } from "@/lib/clicks-label";
import { BackLink } from "./back-link";
import { CountTable } from "./count-table";
import { DailyChart, formatDay } from "./daily-chart";
import { PeriodNav } from "./period-nav";

export const metadata: Metadata = { title: "Estatísticas" };

const PERIODS = [7, 30, 90];

export default function StatsPage(props: PageProps<"/links/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10 sm:py-16">
      <BackLink />
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
        Estatísticas
      </h1>
      <Suspense
        fallback={
          <p className="text-zinc-600 dark:text-zinc-400">
            Carregando estatísticas…
          </p>
        }
      >
        <Stats {...props} />
      </Suspense>
    </main>
  );
}

async function Stats({ params, searchParams }: PageProps<"/links/[id]">) {
  const { id } = await params;
  const { days } = await searchParams;
  const period = PERIODS.find((option) => String(option) === days) ?? 30;
  const stats = await getLinkStats(id, period);
  if (!stats) notFound();
  const clicks = stats.days.reduce((sum, day) => sum + day.clicks, 0);

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="font-medium break-all">{shortUrl(stats.code)}</p>
        <p className="text-sm break-all text-zinc-700 dark:text-zinc-300">
          {stats.url}
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {clicksLabel(stats.total)} no total
        </p>
        {stats.withoutHistory > 0 && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {clicksLabel(stats.withoutHistory)}{" "}
            {stats.withoutHistory === 1
              ? "é de antes do histórico, e não aparece abaixo."
              : "são de antes do histórico, e não aparecem abaixo."}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <PeriodNav id={id} periods={PERIODS} current={period} />
        {/* Anuncia o novo total a quem troca o período pelo leitor de tela. */}
        <p role="status" className="text-lg font-semibold">
          {clicksLabel(clicks)} nos últimos {period} dias
        </p>
      </div>
      {clicks === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Nenhum clique neste período.
        </p>
      ) : (
        <PeriodDetails days={stats.days} referrers={stats.referrers} />
      )}
    </>
  );
}

function PeriodDetails({ days, referrers }: Pick<LinkStats, "days" | "referrers">) {
  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Cliques por dia</h2>
        <DailyChart days={days} />
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            Ver os números em uma tabela
          </summary>
          <CountTable
            label="Cliques por dia"
            header="Dia"
            rows={days
              .toReversed()
              .map(({ date, clicks }) => ({ name: formatDay(date), clicks }))}
          />
        </details>
      </section>
      <section className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">De onde vieram</h2>
        {/* Só texto, sem link: qualquer um pode inventar uma origem. */}
        <CountTable
          label="Origens"
          header="Origem"
          rows={referrers.map(({ referrer, clicks }) => ({
            name: referrer ?? "Direto ou desconhecido",
            clicks,
          }))}
        />
      </section>
    </>
  );
}
