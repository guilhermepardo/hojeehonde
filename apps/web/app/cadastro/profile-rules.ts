// Mesmos limites da API (apps/api/src/auth/auth.schemas.ts).
export const NAME_MAX = 100;
export const ADULT_AGE = 18;
export const BIRTH_DATE_MIN = "1900-01-01";

/** `birthDate` e o dia de hoje no formato AAAA-MM-DD, que se comparam como texto. */
export function isAdult(birthDate: string) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return birthDate <= `${Number(today.slice(0, 4)) - ADULT_AGE}${today.slice(4)}`;
}
