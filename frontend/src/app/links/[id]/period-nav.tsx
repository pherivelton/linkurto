import Link from "next/link";

type PeriodNavProps = { id: string; periods: number[]; current: number };

export function PeriodNav({ id, periods, current }: PeriodNavProps) {
  return (
    <nav aria-label="Período" className="flex flex-wrap gap-2">
      {periods.map((days) => (
        <Link
          key={days}
          href={`/links/${id}?days=${days}`}
          // Trocar o período não precisa voltar ao topo da página.
          scroll={false}
          aria-current={days === current ? "true" : undefined}
          className="rounded-lg border border-zinc-400 px-3 py-1 text-sm font-medium hover:bg-zinc-100 aria-[current]:border-foreground aria-[current]:bg-foreground aria-[current]:text-background dark:border-zinc-600 dark:hover:bg-zinc-800 dark:aria-[current]:border-foreground dark:aria-[current]:bg-foreground forced-colors:aria-[current]:underline"
        >
          {days} dias
        </Link>
      ))}
    </nav>
  );
}
