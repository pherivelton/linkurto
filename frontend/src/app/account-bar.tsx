import Link from "next/link";
import { getAccount } from "@/lib/api";
import { SignOutButton } from "./sign-out-button";

export async function AccountBar() {
  const account = await getAccount();
  if (!account) {
    return (
      <Link href="/entrar" className="underline underline-offset-4">
        Entrar
      </Link>
    );
  }
  return (
    <>
      <span className="min-w-0 break-all">{account.email}</span>
      <SignOutButton />
    </>
  );
}
