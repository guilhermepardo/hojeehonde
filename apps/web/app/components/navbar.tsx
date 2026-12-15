import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "../lib/session";
import { AccountMenu } from "./account-menu";
import { LocationInput } from "./location-input";

export function Navbar() {
  return (
    <header className="sticky top-0 z-10 border-b border-black/10 bg-background/80 backdrop-blur dark:border-white/10">
      <nav className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-4 px-4">
        <Link href="/" className="shrink-0 text-lg font-semibold tracking-tight uppercase">
          Hoje eh onde
        </Link>
        <div className="w-full min-w-0 max-w-xs">
          <Suspense>
            <UserLocation />
          </Suspense>
        </div>
        <div className="shrink-0">
          <Suspense>
            <AccountMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}

/** Só para quem está conectado: o campo pede a localização ao navegador assim que aparece. */
async function UserLocation() {
  return (await getCurrentUser()) && <LocationInput />;
}
