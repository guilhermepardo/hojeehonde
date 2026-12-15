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
      MAIL_FROM: 'Hoje eh onde <nao-responda@mg.example.test>',
    },
  },
});
