import { envSchema } from './env.js';

describe('envSchema', () => {
  const env = {
    DATABASE_URL: 'postgresql://localhost:5432/test',
    APP_URL: 'http://localhost:3000',
    MAIL_FROM: 'app@mg.test.io',
    MAILGUN_DOMAIN: 'mg.test.io',
    MAILGUN_SECRET: 'secret',
    GOOGLE_CLIENT_ID: 'client',
    GOOGLE_CLIENT_SECRET: 'secret',
    GOOGLE_VISION_API_KEY: 'key',
    R2_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
    R2_ACCESS_KEY_ID: 'key-id',
    R2_SECRET_ACCESS_KEY: 'secret',
    R2_PRIVATE_BUCKET: 'test-private',
    R2_PUBLIC_BUCKET: 'test-public',
    R2_PUBLIC_URL: 'https://img.test.io',
  };
  const invalidKeys = (changes: object) =>
    envSchema
      .safeParse({ ...env, ...changes })
      .error?.issues.map(({ path }) => path.join('.'));

  it('accepts two buckets', () => {
    expect(invalidKeys({})).toBeUndefined();
  });

  it('refuses one bucket for both private and public files', () => {
    expect(invalidKeys({ R2_PUBLIC_BUCKET: 'test-private' })).toEqual([
      'R2_PUBLIC_BUCKET',
    ]);
  });

  it('refuses an endpoint that includes the bucket', () => {
    expect(
      invalidKeys({ R2_ENDPOINT: `${env.R2_ENDPOINT}/test-private` }),
    ).toEqual(['R2_ENDPOINT']);
  });
});
