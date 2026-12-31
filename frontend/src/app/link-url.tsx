"use client";

/** No navegador só para receber o mesmo objeto dos botões: veja em LinkList. */
export function LinkUrl({ link }: { link: { url: string } }) {
  return (
    <p className="text-sm break-all text-zinc-700 dark:text-zinc-300">
      {link.url}
    </p>
  );
}
