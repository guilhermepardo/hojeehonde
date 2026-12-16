import Link from "next/link";
import { Suspense } from "react";

import { SearchForm } from "./components/search-form";
import { requireUser } from "./lib/session";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
      <Suspense>
        <AuthenticatedHome />
      </Suspense>
    </main>
  );
}

async function AuthenticatedHome() {
  await requireUser();
  return (
    <>
      <SearchForm />
      <Link href="/eventos/novo" className="self-center pb-8 text-sm underline">
        Divulgar um evento
      </Link>
    </>
  );
}
