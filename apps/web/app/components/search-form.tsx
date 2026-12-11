"use client";

import { ArrowUpIcon, Pill, PillInput, PillPrimaryButton, SearchIcon } from "./pill";
import { SEARCH_FORM_ID } from "./search-form-id";

export function SearchForm() {
  return (
    <form
      id={SEARCH_FORM_ID}
      className="flex w-full flex-1 flex-col justify-center py-16"
      onSubmit={(e) => {
        e.preventDefault();
      }}
    >
      <div className="flex flex-col gap-4">
        <label htmlFor="query" className="text-center text-2xl font-semibold tracking-tight">
          Qual a boa?
        </label>
        <Pill>
          <span className="flex size-10 shrink-0 items-center justify-center text-zinc-500 dark:text-zinc-400">
            <SearchIcon />
          </span>
          <PillInput id="query" name="query" type="search" placeholder="O que você quer?" />
          <PillPrimaryButton aria-label="Pesquisar" title="Pesquisar">
            <ArrowUpIcon />
          </PillPrimaryButton>
        </Pill>
      </div>
    </form>
  );
}
