"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Field, FormError, FormPage, SubmitButton } from "../components/form";
import { errorMessage, postApi } from "../lib/api";

type State = { sentTo?: string; error?: string };

/** Pede o link por email. A resposta é a mesma para quem tem e quem não tem conta. */
export function ForgotPasswordForm() {
  // Controlado: o React limpa os campos não controlados depois de cada envio.
  const [email, setEmail] = useState("");
  const [state, requestLink, pending] = useActionState(async (): Promise<State> => {
    const result = await postApi("/auth/password/forgot", { email });
    return result.ok
      ? { sentTo: email }
      : { error: errorMessage(result.status, { 400: "Confira o email digitado." }) };
  }, {});

  if (state.sentTo) {
    return (
      <FormPage title="Confira seu email">
        <p className="text-center" role="status">
          Se houver uma conta com <strong className="break-all">{state.sentTo}</strong>, o link para
          criar uma nova senha chega em instantes. Ele vale por 1 hora.
        </p>
        <BackToSignIn />
      </FormPage>
    );
  }

  return (
    <FormPage title="Esqueceu sua senha?">
      <p className="text-center">Enviaremos um link para você criar uma nova.</p>
      <form action={requestLink} className="flex flex-col gap-4">
        <Field
          id="email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <FormError>{state.error}</FormError>
        <SubmitButton disabled={pending}>{pending ? "Enviando…" : "Enviar link"}</SubmitButton>
      </form>
      <BackToSignIn />
    </FormPage>
  );
}

const BackToSignIn = () => (
  <p className="text-center text-sm">
    <Link href="/entrar" className="underline">
      Voltar para o login
    </Link>
  </p>
);
