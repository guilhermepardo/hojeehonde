import type { Metadata } from "next";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Entrar | Hoje eh onde" };

export default function SignInPage() {
  return <SignInForm />;
}
