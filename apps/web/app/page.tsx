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
  return <SearchForm />;
}
