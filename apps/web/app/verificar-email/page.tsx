import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmail } from "./verify-email";

export const metadata: Metadata = {
  title: "Confirmar email | Hoje eh onde",
  // O endereço desta página contém o token.
  referrer: "no-referrer",
};

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}
