/** The one form in which addresses are stored, looked up and rate-limited. */
export function normalizeEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}
