import Link from "next/link";
import { getAccount } from "@/lib/api";
import { SignOutButton } from "./sign-out-button";

export async function AccountBar() {
  const { email } = await getAccount();
  return (
    <>
      <Link
        href="/conta"
        className="min-w-0 break-all underline underline-offset-4"
      >
        <span className="sr-only">Minha conta: </span>
        {email}
      </Link>
      <SignOutButton />
    </>
  );
}
