import { Field } from "./form";

// Mesmos limites da API (apps/api/src/auth/auth.schemas.ts).
const PASSWORD_MIN = 12;
const PASSWORD_MAX = 128;

/** Senha nova e repetição. Leia o que foi digitado com `readNewPassword`. */
export function NewPasswordFields({ label }: { label: string }) {
  return (
    <>
      <Field
        id="password"
        name="password"
        type="password"
        label={label}
        hint={`No mínimo ${PASSWORD_MIN} caracteres.`}
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
        required
      />
      <Field
        id="confirmation"
        name="confirmation"
        type="password"
        label="Repita a senha"
        autoComplete="new-password"
        required
      />
    </>
  );
}

/** A senha digitada, ou null quando a repetição não é igual. */
export function readNewPassword(form: FormData) {
  const password = form.get("password");
  return password === form.get("confirmation") ? password : null;
}
