"use client";

import { useActionState } from "react";

import { errorMessage, postApi } from "../lib/api";
import { Field, FormError, SubmitButton } from "./form";

type State = { sent?: boolean; error?: string };

/** Pede um novo link de confirmação. Sem `email`, mostra um campo para digitá-lo. */
export function ResendVerification({ email }: { email?: string }) {
  const [state, resend, pending] = useActionState(
    async (_: State, form: FormData): Promise<State> => {
      const result = await postApi("/auth/email/resend", {
        email: email ?? form.get("email"),
      });
      return result.ok ? { sent: true } : { error: errorMessage(result.status) };
    },
    {},
  );

  return (
    <form action={resend} className="flex flex-col gap-4">
      {!email && <Field id="email" name="email" type="email" label="Email" autoComplete="email" required />}
      <SubmitButton disabled={pending}>{pending ? "Enviando…" : "Reenviar link"}</SubmitButton>
      <p aria-live="polite" className="text-center text-sm text-foreground/60 empty:hidden">
        {state.sent && "Se houver uma conta aguardando confirmação, o novo link chega em instantes."}
      </p>
      <FormError>{state.error}</FormError>
    </form>
  );
}
