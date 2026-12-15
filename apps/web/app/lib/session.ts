import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { cache } from "react";

import { API_URL } from "./api-url";

export type User = { id: string; firstName: string; lastName: string; email: string };

export type PendingGoogleSignUp = { email: string; firstName: string; lastName: string };

// A API usa o segundo nome quando o site é aberto por HTTP fora de localhost.
const SESSION_COOKIES = ["__Host-sid", "sid"];
const GOOGLE_SIGN_UP_COOKIES = ["__Host-google_sign_up", "google_sign_up"];

/** Quem está conectado, ou null. Só no servidor, e dentro de um <Suspense>: lê cookies. */
export const getCurrentUser = cache(() =>
  getWithCookie<User>("/auth/me", SESSION_COOKIES, 401),
);

/** Para páginas só de quem está conectado: os demais vão para o login. Mesmas condições. */
export async function requireUser(): Promise<User> {
  return (await getCurrentUser()) ?? redirect("/entrar");
}

/** O cadastro que a volta do Google deixou por completar, ou null. Mesmas condições. */
export function getPendingGoogleSignUp() {
  return getWithCookie<PendingGoogleSignUp>("/auth/google/sign-up", GOOGLE_SIGN_UP_COOKIES, 404);
}

/** GET na API com um dos cookies do visitante. Null sem cookie, com `absentStatus` ou em falha. */
async function getWithCookie<T>(
  path: string,
  cookieNames: string[],
  absentStatus: number,
): Promise<T | null> {
  const jar = await cookies();
  const cookie = cookieNames
    .map((name) => jar.get(name))
    .filter((found) => found !== undefined)
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
  if (!cookie) return null;

  try {
    const response = await fetch(`${API_URL}${path}`, { headers: { cookie }, cache: "no-store" });
    if (response.ok) return await response.json();
    if (response.status !== absentStatus) console.error(`GET ${path} respondeu ${response.status}`);
  } catch (error) {
    // O Next interrompe a pré-renderização com erros próprios, que não são falhas da API.
    unstable_rethrow(error);
    console.error(`A API não respondeu a GET ${path}`, error);
  }
  return null;
}
