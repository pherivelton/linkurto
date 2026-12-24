import type { LinkStats } from "@/lib/api";
import { clicksLabel } from "@/lib/clicks-label";

/** "2026-12-24" vira "24/12/2026". */
export function formatDay(date: string): string {
  return date.split("-").reverse().join("/");
}

/** Metade do eixo, em um número redondo: 1, 2, 5, 10, 20, 50... */
function axisStep(max: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, max / 2)));
  return [1, 2, 5, 10].map((n) => n * power).find((step) => step * 2 >= max)!;
}

/**
 * Um dia por barra, com a data e o número ao passar o mouse. As barras ficam
 * fora do leitor de tela e do Tab: os mesmos números estão na tabela abaixo.
 */
export function DailyChart({ days }: { days: LinkStats["days"] }) {
  const step = axisStep(Math.max(...days.map(({ clicks }) => clicks)));
  return (
    <figure className="flex flex-col gap-2 text-xs text-zinc-600 dark:text-zinc-400">
      <div aria-hidden="true" className="flex gap-2 pt-2">
        <div className="flex h-40 flex-col justify-between text-right tabular-nums">
          {[step * 2, step, 0].map((tick) => (
            // Sem altura, o número fica centrado na linha dele.
            <span key={tick} className="flex h-0 items-center justify-end">
              {tick.toLocaleString("pt-BR")}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-40">
            <div className="absolute inset-0 flex flex-col justify-between">
              {[step * 2, step, 0].map((tick) => (
                <div
                  key={tick}
                  className="h-0 border-t border-zinc-200 dark:border-zinc-800"
                />
              ))}
            </div>
            <div className="relative flex h-full gap-px sm:gap-0.5">
              {days.map(({ date, clicks }) => (
                // A área do mouse é a coluna toda, e não só a barra.
                <div
                  key={date}
                  title={`${formatDay(date)}: ${clicksLabel(clicks)}`}
                  className="group flex h-full flex-1 items-end justify-center"
                >
                  <div
                    style={{ height: `${(clicks / (step * 2)) * 100}%` }}
                    className="w-full max-w-6 rounded-t-sm bg-blue-600 group-hover:bg-blue-800 dark:bg-blue-500 dark:group-hover:bg-blue-300 forced-colors:bg-[CanvasText]!"
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-between pt-2 tabular-nums">
            <span>{formatDay(days[0].date).slice(0, 5)}</span>
            <span>{formatDay(days[days.length - 1].date).slice(0, 5)}</span>
          </div>
        </div>
      </div>
      <figcaption>
        Os dias seguem o horário de São Paulo e vão até hoje.
      </figcaption>
    </figure>
  );
}
