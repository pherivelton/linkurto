import Link from "next/link";

type BackLinkProps = { href?: string; children?: string };

export function BackLink({
  href = "/",
  children = "Voltar para seus links",
}: BackLinkProps) {
  return (
    <Link
      href={href}
      className="self-start text-sm font-medium text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
    >
      {children}
    </Link>
  );
}
