import Link from "next/link";

import { getCurrentUser } from "../lib/session";
import { SignOutButton } from "./sign-out-button";

export async function AccountMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/entrar" className="text-sm font-medium hover:underline">
        Entrar
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden max-w-32 truncate sm:inline">Olá, {user.firstName}</span>
      <SignOutButton />
    </div>
  );
}
