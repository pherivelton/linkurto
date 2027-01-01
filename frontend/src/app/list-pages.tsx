import Link from "next/link";

type ListPagesProps = {
  /** O endereço da primeira página. */
  first: string;
  isFirst: boolean;
  /** O endereço da próxima página. Sem ele, esta é a última. */
  next: string | null;
  firstLabel: string;
  nextLabel: string;
};

const LINK_STYLE =
  "rounded-lg border border-zinc-400 px-3 py-1 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800";

export function ListPages({
  first,
  isFirst,
  next,
  firstLabel,
  nextLabel,
}: ListPagesProps) {
  if (isFirst && !next) return null;
  return (
    <nav aria-label="Páginas" className="flex flex-wrap gap-2">
      {!isFirst && (
        <Link href={first} className={LINK_STYLE}>
          {firstLabel}
        </Link>
      )}
      {next && (
        <Link href={next} className={LINK_STYLE}>
          {nextLabel}
        </Link>
      )}
    </nav>
  );
}
