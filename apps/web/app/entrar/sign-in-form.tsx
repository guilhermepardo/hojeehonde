"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useActionState, useState } from "react";

import { Field, FormError, FormPage, SubmitButton } from "../components/form";
import { GoogleButton } from "../components/google-button";
import { ResendVerification } from "../components/resend-verification";
import { errorMessage, postApi } from "../lib/api";
import { GoogleSignInError } from "./google-sign-in-error";

type State = { unverified?: string; error?: string };

export function SignInForm() {
  const router = useRouter();
  // Controlado: o React limpa os campos não controlados depois de cada envio.
  const [email, setEmail] = useState("");
  const [state, signIn, pending] = useActionState(
    async (_: State, form: FormData): Promise<State> => {
      const result = await postApi("/auth/sign-in", { email, password: form.get("password") });
      if (result.ok) {
        router.replace("/");
        router.refresh();
        return {};
      }
      if (result.code === "email_unverified") return { unverified: email };
      return { error: errorMessage(result.status, { 401: "Email ou senha incorretos." }) };
    },
    {},
  );

  if (state.unverified) {
    return (
      <FormPage title="Confirme seu email">
        <p className="text-center" role="status">
          Para entrar, abra o link que enviamos para{" "}
          <strong className="break-all">{state.unverified}</strong>. Se ele venceu ou não chegou,
          peça outro.
        </p>
        <ResendVerification email={state.unverified} />
      </FormPage>
    );
  }

  return (
    <FormPage title="Entre na sua conta">
      <Suspense>
        <GoogleSignInError />
      </Suspense>
      <GoogleButton>Entrar com o Google</GoogleButton>
      <form action={signIn} className="flex flex-col gap-4">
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
        <Field
          id="password"
          name="password"
          type="password"
          label="Senha"
          autoComplete="current-password"
          required
        />
        <Link href="/esqueci-senha" className="self-end px-4 text-sm underline">
          Esqueci minha senha
        </Link>
        <FormError>{state.error}</FormError>
        <SubmitButton disabled={pending}>{pending ? "Entrando…" : "Entrar"}</SubmitButton>
      </form>
      <p className="text-center text-sm">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="underline">
          Criar conta
        </Link>
      </p>
    </FormPage>
  );
}
