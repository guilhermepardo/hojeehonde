import type { ConfigService } from '@nestjs/config';
import type { Env } from './env.js';

/** The origins whose pages may sign in and write with the session cookie. */
export function trustedOrigins(config: ConfigService<Env, true>): string[] {
  const urls: string[] = [
    config.get('APP_URL'),
    ...config.get<string[]>('TRUSTED_ORIGINS'),
  ];
  return urls.map((url) => new URL(url).origin);
}

/** Browsers drop `Secure` cookies over plain HTTP, except on localhost. */
export function acceptsSecureCookies(origin: string): boolean {
  const { protocol, hostname } = new URL(origin);
  return protocol === 'https:' || hostname === 'localhost';
}
