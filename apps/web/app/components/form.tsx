import type { ComponentProps, ReactNode } from "react";

import { Pill, PillInput } from "./pill";

/** Coluna central das telas de conta. */
export function FormPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-16">
      <h1 className="text-center text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}

export function Field({
  label,
  hint,
  id,
  ...props
}: ComponentProps<"input"> & { id: string; label: string; hint?: string }) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="px-4 text-sm font-medium">
        {label}
      </label>
      <Pill>
        <PillInput id={id} aria-describedby={hintId} {...props} />
      </Pill>
      {hint && (
        <p id={hintId} className="px-4 text-xs text-foreground/60">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SubmitButton(props: ComponentProps<"button">) {
  return (
    <button
      type="submit"
      {...props}
      className="h-12 w-full rounded-full bg-blue-600 px-6 font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-40"
    />
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return (
    <p role="alert" className="text-center text-sm text-red-600 empty:hidden dark:text-red-400">
      {children}
    </p>
  );
}
