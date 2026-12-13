import Link from "next/link";

import { LocationInput } from "./location-input";

export function Navbar() {
  return (
    <header className="sticky top-0 z-10 border-b border-black/10 bg-background/80 backdrop-blur dark:border-white/10">
      <nav className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-4 px-4">
        <Link href="/" className="shrink-0 text-lg font-semibold tracking-tight uppercase">
          Hoje eh onde
        </Link>
        <div className="w-full max-w-xs">
          <LocationInput />
        </div>
      </nav>
    </header>
  );
}
