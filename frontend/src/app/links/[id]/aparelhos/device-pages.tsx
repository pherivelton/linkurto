import Link from "next/link";

type DevicePagesProps = {
  id: string;
  isFirst: boolean;
  nextCursor: string | null;
};

const LINK_STYLE =
  "rounded-lg border border-zinc-400 px-3 py-1 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800";

export function DevicePages({ id, isFirst, nextCursor }: DevicePagesProps) {
  if (isFirst && !nextCursor) return null;
  const path = `/links/${id}/aparelhos`;
  return (
    <nav aria-label="Páginas" className="flex flex-wrap gap-2">
      {!isFirst && (
        <Link href={path} className={LINK_STYLE}>
          Ver os mais recentes
        </Link>
      )}
      {nextCursor && (
        <Link href={`${path}?after=${nextCursor}`} className={LINK_STYLE}>
          Próximos aparelhos
        </Link>
      )}
    </nav>
  );
}
