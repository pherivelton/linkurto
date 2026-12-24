import { getAccount } from "@/lib/api";
import { SignOutButton } from "./sign-out-button";

export async function AccountBar() {
  const { email } = await getAccount();
  return (
    <>
      <span className="min-w-0 break-all">{email}</span>
      <SignOutButton />
    </>
  );
}
