import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLinkStats, shortUrl, type LinkStats } from "@/lib/api";
import { clicksLabel } from "@/lib/clicks-label";
import { BackLink } from "../../back-link";
import { CountTable } from "./count-table";
import { DailyChart, formatDay } from "./daily-chart";
import { PeriodNav } from "./period-nav";

export const metadata: Metadata = { title: "Estatísticas" };

const PERIODS = [7, 30];

export default function StatsPage(props: PageProps<"/links/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 pt-5 pb-8">
      <BackLink />
      {/* No celular com a letra grande, a palavra não cabe na linha. */}
      <h1 tabIndex={-1} className="title hyphens-auto">
        Estatísticas
      </h1>
      <Suspense
        fallback={
          <p className="text-muted">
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
  const result = await getLinkStats(id, period);
  if (!result) notFound();
  if ("error" in result) {
    // Com a mesma key do sucesso, o período escolhido não perde o foco.
    return (
      <div key="period" className="flex flex-col gap-3">
        <PeriodNav id={id} periods={PERIODS} current={period} />
        {/* Já na página, para o próximo total ser anunciado. */}
        <p key="total" role="status" className="sr-only" />
        {/* Com o período na key, um aviso igual volta a ser anunciado. */}
        <p
          key={`error-${period}`}
          role="alert"
          className="notice-error"
        >
          {result.error}
        </p>
      </div>
    );
  }
  const stats = result.data;
  const clicks = stats.days.reduce((sum, day) => sum + day.clicks, 0);

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="font-semibold break-all">{shortUrl(stats.code)}</p>
        <p className="text-sm break-all">
          {stats.url}
        </p>
        <p className="text-sm text-muted">
          {clicksLabel(stats.total)} no total
        </p>
        {stats.withoutHistory > 0 && (
          <p className="text-sm text-muted">
            {clicksLabel(stats.withoutHistory)}{" "}
            {stats.withoutHistory === 1 ? "conta" : "contam"} só no total: a data
            e a origem ficam guardadas por 30 dias, de até 10.000 cliques a cada
            24 horas, ou 50.000 somando todos os seus links.
          </p>
        )}
        <Link
          href={`/links/${id}/aparelhos`}
          className="button-secondary button-small mt-2 self-start"
        >
          Ver aparelhos
        </Link>
      </div>
      <div key="period" className="mt-4 flex flex-col gap-3">
        <PeriodNav id={id} periods={PERIODS} current={period} />
        {/* Anuncia o novo total a quem troca o período pelo leitor de tela. */}
        <p key="total" role="status" className="text-xl font-bold">
          {clicksLabel(clicks)} nos últimos {period} dias
        </p>
      </div>
      {clicks === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center text-muted">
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
      <section className="mt-4 flex flex-col gap-3">
        <h2 className="text-xl font-bold">Cliques por dia</h2>
        <DailyChart days={days} />
        <details>
          <summary className="link w-fit cursor-pointer text-sm">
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
      <section className="mt-4 flex flex-col gap-1">
        <h2 className="text-xl font-bold">De onde vieram</h2>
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
