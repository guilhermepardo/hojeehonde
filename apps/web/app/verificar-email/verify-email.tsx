"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { FormError, FormPage, SubmitButton } from "../components/form";
import { ResendVerification } from "../components/resend-verification";
import { errorMessage, postApi } from "../lib/api";

type State = { status: "verifying" | "verified" | "invalid" | "error"; error?: string };

/** Confirma o email assim que a página do link abre. */
export function VerifyEmail() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<State>({ status: "verifying" });
  // O token vale uma vez só, e em desenvolvimento o React executa os efeitos duas vezes.
  const sentToken = useRef<string | null>(null);

  const verify = useCallback(async () => {
    const result = await postApi("/auth/email/verify", { token });
    if (result.ok) setState({ status: "verified" });
    else if (result.status === 400) setState({ status: "invalid" });
    else setState({ status: "error", error: errorMessage(result.status) });
  }, [token]);

  useEffect(() => {
    if (!token || sentToken.current === token) return;
    sentToken.current = token;
    void verify();
  }, [token, verify]);

  if (state.status === "verified") {
    return (
      <FormPage title="Email confirmado">
        <p className="text-center" role="status">
          Sua conta está ativa.{" "}
          <Link href="/entrar" className="underline">
            Entrar
          </Link>
        </p>
      </FormPage>
    );
  }

  if (!token || state.status === "invalid") {
    return (
      <FormPage title="Link inválido, expirado ou já usado">
        <p className="text-center">Se seu email ainda não foi confirmado, peça um novo link.</p>
        <ResendVerification />
      </FormPage>
    );
  }

  if (state.status === "error") {
    return (
      <FormPage title="Não foi possível confirmar">
        <FormError>{state.error}</FormError>
        <SubmitButton
          type="button"
          onClick={() => {
            setState({ status: "verifying" });
            void verify();
          }}
        >
          Tentar de novo
        </SubmitButton>
      </FormPage>
    );
  }

  return (
    <FormPage title="Confirmando seu email…">
      <p className="text-center" role="status">
        Só um instante.
      </p>
    </FormPage>
  );
}
