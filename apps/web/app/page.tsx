import { SearchForm } from "./components/search-form";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
      <SearchForm />
    </main>
  );
}
