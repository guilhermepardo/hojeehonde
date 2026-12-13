import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";

import { API_URL } from "./api-url";

export type User = { id: string; firstName: string; lastName: string; email: string };

// A API usa o segundo nome quando o site é aberto por HTTP fora de localhost.
const SESSION_COOKIES = ["__Host-sid", "sid"];

/** Quem está conectado, ou null. Só no servidor, e dentro de um <Suspense>: lê cookies. */
export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const cookie = SESSION_COOKIES.map((name) => jar.get(name))
    .filter((found) => found !== undefined)
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
  if (!cookie) return null;

  try {
    const response = await fetch(`${API_URL}/auth/me`, { headers: { cookie }, cache: "no-store" });
    if (response.ok) return await response.json();
    if (response.status !== 401) console.error(`GET /auth/me respondeu ${response.status}`);
  } catch (error) {
    // O Next interrompe a pré-renderização com erros próprios, que não são falhas da API.
    unstable_rethrow(error);
    console.error("A API não respondeu a GET /auth/me", error);
  }
  return null;
}
