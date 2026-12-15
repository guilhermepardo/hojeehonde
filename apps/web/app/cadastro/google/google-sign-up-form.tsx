"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, type ChangeEvent } from "react";

import { Field, FormError, FormPage, SubmitButton } from "../../components/form";
import { errorMessage, postApi } from "../../lib/api";
import type { PendingGoogleSignUp } from "../../lib/session";
import { ADULT_AGE, BIRTH_DATE_MIN, isAdult, NAME_MAX } from "../profile-rules";

/** Pede o que o Google não informa. O email já vem confirmado e não muda. */
export function GoogleSignUpForm({ email, firstName, lastName }: PendingGoogleSignUp) {
  const router = useRouter();
  // Controlados: o React limpa os campos não controlados depois de cada envio.
  const [profile, setProfile] = useState({ firstName, lastName, birthDate: "" });
  const profileField = (name: keyof typeof profile) => ({
    id: name,
    name,
    value: profile[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) =>
      setProfile((current) => ({ ...current, [name]: e.target.value })),
    required: true,
  });
  const [error, signUp, pending] = useActionState(async (): Promise<string | undefined> => {
    if (!isAdult(profile.birthDate)) {
      return `Você precisa ter no mínimo ${ADULT_AGE} anos para criar uma conta.`;
    }
    const result = await postApi("/auth/google/sign-up", profile);
    if (!result.ok) {
      return errorMessage(result.status, {
        400: "Confira os dados preenchidos.",
        404: "Este cadastro expirou. Entre com o Google de novo.",
        409: "Este email já está cadastrado. Volte e entre na sua conta.",
      });
    }
    router.replace("/");
    router.refresh();
  }, undefined);

  return (
    <FormPage title="Complete seu cadastro">
      <p className="text-center">
        Sua conta usará o email <strong className="break-all">{email}</strong>.
      </p>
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
        <FormError>{error}</FormError>
        <SubmitButton disabled={pending}>{pending ? "Criando…" : "Criar conta"}</SubmitButton>
      </form>
    </FormPage>
  );
}
