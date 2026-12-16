import { z } from 'zod';

/** Validated at startup: a missing or malformed variable stops the app there. */
export const envSchema = z
  .object({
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
    /** An API key restricted to the Cloud Vision API. Not related to sign-in with Google. */
    GOOGLE_VISION_API_KEY: z.string().min(1),
    /** The account's S3 endpoint. The dashboard may show it with a bucket at the end: leave that out. */
    R2_ENDPOINT: z
      .url({ protocol: /^https$/ })
      .refine((url) => new URL(url).pathname === '/', {
        error: 'must not include the bucket name',
      }),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_PRIVATE_BUCKET: z.string().min(1),
    R2_PUBLIC_BUCKET: z.string().min(1),
    /** Where the public bucket's files are opened from: its r2.dev URL, or a custom domain. */
    R2_PUBLIC_URL: z.url({ protocol: /^https$/ }),
  })
  .refine((env) => env.R2_PRIVATE_BUCKET !== env.R2_PUBLIC_BUCKET, {
    path: ['R2_PUBLIC_BUCKET'],
    error: 'must not be the private bucket',
  });

export type Env = z.infer<typeof envSchema>;
