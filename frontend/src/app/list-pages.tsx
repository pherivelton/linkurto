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
        <Link href={first} className="button-secondary button-small">
          {firstLabel}
        </Link>
      )}
      {next && (
        <Link href={next} className="button-secondary button-small">
          {nextLabel}
        </Link>
      )}
    </nav>
  );
}
