type Result<T> = { ok: true; data: T } | { ok: false; status: number; code?: string };

/** POST na API. Devolve o status 0 quando ela não responde. */
export function postApi<T = unknown>(path: string, body: object) {
  return post<T>(path, {
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Como postApi, para enviar arquivos: o navegador define o content-type. */
export function postForm<T = unknown>(path: string, body: FormData) {
  return post<T>(path, { body });
}

async function post<T>(path: string, init: RequestInit): Promise<Result<T>> {
  try {
    const response = await fetch(`/api${path}`, { method: "POST", ...init });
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
