import { normalizeEmail } from '../users/normalize-email.js';

/** The address a request body names, or `''`. Runs before validation, so it checks the type. */
export function accountEmail(req: { body?: { email?: unknown } }): string {
  const email = req.body?.email;
  return typeof email === 'string' ? normalizeEmail(email) : '';
}
