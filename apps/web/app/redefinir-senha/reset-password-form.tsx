"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { FormError, FormPage, SubmitButton } from "../components/form";
import { NewPasswordFields, readNewPassword } from "../components/new-password-fields";
import { errorMessage, postApi } from "../lib/api";

type State = { status?: "done" | "invalid"; error?: string };

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const [state, reset, pending] = useActionState(
    async (_: State, form: FormData): Promise<State> => {
      const password = readNewPassword(form);
      if (password === null) return { error: "As senhas não são iguais." };

      const result = await postApi("/auth/password/reset", { token, password });
      if (result.ok) {
        // As sessões foram encerradas, inclusive a deste navegador: atualiza a barra do topo.
        router.refresh();
        return { status: "done" };
      }
      if (result.code === "invalid_link") return { status: "invalid" };
      return { error: errorMessage(result.status, { 400: "Confira a senha digitada." }) };
    },
    {},
  );

  if (state.status === "done") {
    return (
      <FormPage title="Senha alterada">
        <p className="text-center" role="status">
          Por segurança, sua conta foi desconectada de todos os aparelhos.{" "}
          <Link href="/entrar" className="underline">
            Entrar com a nova senha
          </Link>
        </p>
      </FormPage>
    );
  }

  if (!token || state.status === "invalid") {
    return (
      <FormPage title="Link inválido, expirado ou já usado">
        <p className="text-center">
          <Link href="/esqueci-senha" className="underline">
            Pedir um novo link
          </Link>
        </p>
      </FormPage>
    );
  }

  return (
    <FormPage title="Crie uma nova senha">
      <form action={reset} className="flex flex-col gap-4">
        <NewPasswordFields label="Nova senha" />
        <FormError>{state.error}</FormError>
        <SubmitButton disabled={pending}>{pending ? "Salvando…" : "Salvar nova senha"}</SubmitButton>
      </form>
    </FormPage>
  );
}
