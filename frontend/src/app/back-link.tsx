import Link from "next/link";

type BackLinkProps = { href?: string; children?: string };

export function BackLink({
  href = "/",
  children = "Voltar para seus links",
}: BackLinkProps) {
  return (
    <Link
      href={href}
      className="link self-start text-sm"
    >
      {children}
    </Link>
  );
}
