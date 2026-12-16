import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // The files share one database.
    fileParallelism: false,
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: './test/global-setup.ts',
    // Takes precedence over .env. A database of its own: the tests write to it.
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgresql://root:root@localhost:5432/homestead_test?schema=public',
      APP_URL: 'http://localhost:3000',
      TRUSTED_ORIGINS: '',
      // Not the account in .env: tests must not send real email.
      MAILGUN_DOMAIN: 'mg.example.test',
      MAILGUN_SECRET: 'test',
      MAILGUN_ENDPOINT: 'mailgun.invalid',
      GOOGLE_CLIENT_ID: 'google-client',
      GOOGLE_CLIENT_SECRET: 'test',
      GOOGLE_VISION_API_KEY: 'test',
      // Not the buckets in .env: tests must not write to them.
      R2_ENDPOINT: 'https://r2.invalid',
      R2_ACCESS_KEY_ID: 'test',
      R2_SECRET_ACCESS_KEY: 'test',
      R2_PRIVATE_BUCKET: 'test-private',
      R2_PUBLIC_BUCKET: 'test-public',
      R2_PUBLIC_URL: 'https://img.example.test',
      MAIL_FROM: 'Hoje eh onde <nao-responda@mg.example.test>',
    },
  },
});
