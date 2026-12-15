import type { Metadata } from "next";
import { Suspense } from "react";

import { FormPage } from "../../components/form";
import { GoogleButton } from "../../components/google-button";
import { getPendingGoogleSignUp } from "../../lib/session";
import { GoogleSignUpForm } from "./google-sign-up-form";

export const metadata: Metadata = { title: "Completar cadastro | Hoje eh onde" };

export default function GoogleSignUpPage() {
  return (
    <Suspense>
      <PendingSignUp />
    </Suspense>
  );
}

async function PendingSignUp() {
  const pending = await getPendingGoogleSignUp();
  if (pending) return <GoogleSignUpForm {...pending} />;
  return (
    <FormPage title="Este cadastro expirou">
      <p className="text-center">Entre com o Google de novo para continuar.</p>
      <GoogleButton>Continuar com o Google</GoogleButton>
    </FormPage>
  );
}
