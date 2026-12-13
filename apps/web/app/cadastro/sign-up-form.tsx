"use client";

import Link from "next/link";
import { useActionState, useState, type ChangeEvent } from "react";

import { Field, FormError, FormPage, SubmitButton } from "../components/form";
import { ResendVerification } from "../components/resend-verification";
import { errorMessage, postApi } from "../lib/api";

// Mesmos limites da API (apps/api/src/auth/auth.schemas.ts).
const PASSWORD_MIN = 12;
const PASSWORD_MAX = 128;
const NAME_MAX = 100;
const ADULT_AGE = 18;
const BIRTH_DATE_MIN = "1900-01-01";

type SignUpResult = { email: string; verificationEmailSent: boolean };
type State = { created?: SignUpResult; error?: string };

/** `birthDate` e o dia de hoje no formato AAAA-MM-DD, que se comparam como texto. */
function isAdult(birthDate: string) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return birthDate <= `${Number(today.slice(0, 4)) - ADULT_AGE}${today.slice(4)}`;
}

export function SignUpForm() {
  // Controlados: o React limpa os campos não controlados depois de cada envio.
  const [profile, setProfile] = useState({ firstName: "", lastName: "", birthDate: "", email: "" });
  const profileField = (name: keyof typeof profile) => ({
    id: name,
    name,
    value: profile[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) =>
      setProfile((current) => ({ ...current, [name]: e.target.value })),
    required: true,
  });
  const [state, signUp, pending] = useActionState(
    async (_: State, form: FormData): Promise<State> => {
      if (!isAdult(profile.birthDate)) {
        return { error: `Você precisa ter no mínimo ${ADULT_AGE} anos para criar uma conta.` };
      }
      const password = form.get("password");
      if (password !== form.get("confirmation")) {
        return { error: "As senhas não são iguais." };
      }
      const result = await postApi<SignUpResult>("/auth/sign-up", { ...profile, password });
      return result.ok
        ? { created: result.data }
        : {
            error: errorMessage(result.status, {
              400: "Confira os dados preenchidos.",
              409: "Este email já está cadastrado.",
            }),
          };
    },
    {},
  );

  if (state.created) {
    const { email: address, verificationEmailSent } = state.created;
    return (
      <FormPage title="Confirme seu email">
        <p className="text-center" role="status">
          {verificationEmailSent ? (
            <>
              Enviamos um link para <strong className="break-all">{address}</strong>. Abra-o em até
              24 horas para ativar sua conta.
            </>
          ) : (
            <>
              Sua conta foi criada, mas não conseguimos enviar o link para{" "}
              <strong className="break-all">{address}</strong>. Tente reenviar.
            </>
          )}
        </p>
        <ResendVerification email={address} />
      </FormPage>
    );
  }

  return (
    <FormPage title="Crie sua conta">
      <form action={signUp} className="flex flex-col gap-4">
        <Field
          {...profileField("firstName")}
          label="Nome"
          autoComplete="given-name"
          maxLength={NAME_MAX}
        />
        <Field
          {...profileField("lastName")}
          label="Sobrenome"
          autoComplete="family-name"
          maxLength={NAME_MAX}
        />
        <Field
          {...profileField("birthDate")}
          type="date"
          label="Data de nascimento"
          hint={`É preciso ter no mínimo ${ADULT_AGE} anos.`}
          autoComplete="bday"
          min={BIRTH_DATE_MIN}
        />
        <Field {...profileField("email")} type="email" label="Email" autoComplete="email" />
        <Field
          id="password"
          name="password"
          type="password"
          label="Senha"
          hint={`No mínimo ${PASSWORD_MIN} caracteres.`}
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
          maxLength={PASSWORD_MAX}
          required
        />
        <Field
          id="confirmation"
          name="confirmation"
          type="password"
          label="Repita a senha"
          autoComplete="new-password"
          required
        />
        <FormError>{state.error}</FormError>
        <SubmitButton disabled={pending}>{pending ? "Criando…" : "Criar conta"}</SubmitButton>
      </form>
      <p className="text-center text-sm">
        Já tem conta?{" "}
        <Link href="/entrar" className="underline">
          Entrar
        </Link>
      </p>
    </FormPage>
  );
}
