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

/**
 * The one of `origins` the visitor opened the site from, else the first, APP_URL's. The headers
 * only choose from the list: a forged host can't send anyone elsewhere.
 */
export function requestOrigin(
  headers: Record<string, string | string[] | undefined>,
  origins: string[],
): string {
  // The web app's proxy replaces `host` with the API's own.
  const host = headers['x-forwarded-host'] ?? headers.host;
  return origins.find((origin) => new URL(origin).host === host) ?? origins[0];
}

/** Whether cookies can be `Secure`: only if every origin the site is opened from accepts them. */
export function secureCookies(config: ConfigService<Env, true>): boolean {
  return trustedOrigins(config).every(acceptsSecureCookies);
}

/** Browsers drop `Secure` cookies over plain HTTP, except on localhost. */
export function acceptsSecureCookies(origin: string): boolean {
  const { protocol, hostname } = new URL(origin);
  return protocol === 'https:' || hostname === 'localhost';
}
