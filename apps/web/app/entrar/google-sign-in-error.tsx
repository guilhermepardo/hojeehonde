"use client";

import { useSearchParams } from "next/navigation";

import { FormError } from "../components/form";

// Códigos que a API põe no endereço (apps/api/src/auth/google.controller.ts).
const messages: Record<string, string> = {
  google: "Não foi possível entrar com o Google. Tente de novo.",
  "email-nao-confirmado":
    "Já existe uma conta com este email, ainda não confirmada. Abra o link que enviamos para você ou entre com sua senha para pedir outro. Depois, use o Google.",
};

/** Explica por que a volta do Google terminou aqui. */
export function GoogleSignInError() {
  const code = useSearchParams().get("erro");
  return <FormError>{code && Object.hasOwn(messages, code) ? messages[code] : null}</FormError>;
}
