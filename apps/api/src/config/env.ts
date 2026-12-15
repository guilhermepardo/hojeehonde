import { z } from 'zod';

/** Validated at startup: a missing or malformed variable stops the app there. */
export const envSchema = z.object({
  DATABASE_URL: z.url(),
  /** Public URL of the web app: links in emails open pages there. */
  APP_URL: z.url({ protocol: /^https?$/ }),
  /** More origins the web app is opened from, comma-separated, e.g. another host name in development. */
  TRUSTED_ORIGINS: z
    .string()
    .default('')
    .transform((list) => list.split(',').map((origin) => origin.trim()))
    .transform((origins) => origins.filter(Boolean))
    .pipe(z.array(z.url({ protocol: /^https?$/ }))),
  MAIL_FROM: z.string().min(1),
  MAILGUN_DOMAIN: z.hostname(),
  MAILGUN_SECRET: z.string().min(1),
  /** A host, without `https://`. */
  MAILGUN_ENDPOINT: z.hostname().default('api.mailgun.net'),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
});

export type Env = z.infer<typeof envSchema>;
