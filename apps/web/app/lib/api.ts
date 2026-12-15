/** POST na API. Devolve o status 0 quando ela não responde. */
export async function postApi<T = unknown>(
  path: string,
  body: object,
): Promise<{ ok: true; data: T } | { ok: false; status: number; code?: string }> {
  try {
    const response = await fetch(`/api${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : undefined;
    return response.ok
      ? { ok: true, data: data as T }
      : { ok: false, status: response.status, code: data?.errorCode };
  } catch {
    return { ok: false, status: 0 };
  }
}

export function errorMessage(status: number, messages: Record<number, string> = {}) {
  if (messages[status]) return messages[status];
  if (status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  return "Algo deu errado. Tente de novo em instantes.";
}
