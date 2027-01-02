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
          className="button-secondary button-small aria-[current]:border-brand aria-[current]:bg-brand aria-[current]:text-on-brand forced-colors:aria-[current]:underline"
        >
          {days} dias
        </Link>
      ))}
    </nav>
  );
}
