import Link from "next/link";

export function BackLink() {
  return (
    <Link
      href="/"
      className="self-start text-sm font-medium text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
    >
      Voltar para seus links
    </Link>
  );
}
