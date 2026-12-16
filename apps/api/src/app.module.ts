import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AuthenticationModule, google } from '@nestjs/authentication';
import { MailModule } from '@nestjs/mail';
import { StorageModule } from '@nestjs/storage';
import {
  minutes,
  normalizeIp,
  ThrottlerGuard,
  ThrottlerModule,
} from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config/env.js';
import {
  requestOrigin,
  secureCookies,
  trustedOrigins,
} from './config/origins.js';
import { EventImagesModule } from './event-images/event-images.module.js';
import { MailgunTransport } from './mail/mailgun.transport.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { createStorageOptions } from './storage/storage.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    PrismaModule,
    ThrottlerModule.forRoot([
      // Per IP address, on every route.
      { name: 'default', ttl: minutes(1), limit: 100 },
      // Per email and IP address, wherever the request body names an account.
      {
        name: 'account',
        ttl: minutes(15),
        limit: 5,
        skipIf: (context) => !accountEmail(context.switchToHttp().getRequest()),
        getTracker: (req) => `${accountEmail(req)}|${normalizeIp(req.ip)}`,
      },
    ]),
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        transport: new MailgunTransport({
          domain: config.get('MAILGUN_DOMAIN'),
          apiKey: config.get('MAILGUN_SECRET'),
          endpoint: config.get('MAILGUN_ENDPOINT'),
        }),
        from: config.get('MAIL_FROM'),
      }),
    }),
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createStorageOptions,
    }),
    // Registers a global guard: every route needs a signed-in user unless marked @Public().
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        session: {
          absoluteTtl: '30d', // signed out after 30 days, however active
          idleTtl: '7d', // or after 7 days without a visit
          trustedOrigins: trustedOrigins(config),
          cookie: {
            secure: secureCookies(config),
          },
        },
        emailVerification: {
          url: new URL('/verificar-email', config.get('APP_URL')).toString(),
          ttl: '24h',
        },
        passwordReset: {
          url: new URL('/redefinir-senha', config.get('APP_URL')).toString(),
          ttl: '1h', // also stated in the email
        },
        oidc: {
          // Through the web app's /api proxy, so the cookies belong to its origin.
          callbackUrl: ({ headers }) =>
            new URL(
              '/api/auth/google/callback',
              requestOrigin(headers, trustedOrigins(config)),
            ).toString(),
          providers: {
            google: google({
              clientId: config.get('GOOGLE_CLIENT_ID'),
              clientSecret: config.get('GOOGLE_CLIENT_SECRET'),
            }),
          },
          cookie: { secure: secureCookies(config) },
        },
      }),
    }),
    AuthModule,
    EventImagesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    ThrottlerGuard,
    // useExisting, not useClass, so tests can override ThrottlerGuard.
    { provide: APP_GUARD, useExisting: ThrottlerGuard },
  ],
})
export class AppModule {}
