import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { trustedOrigins } from './config/origins.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // The web app proxies /api here: rate limits must see the visitor's address, not the proxy's.
  app.set('trust proxy', process.env.TRUST_PROXY ?? 'loopback');
  // Refuses writes posted by other sites' pages.
  app.enableCsrfProtection({
    trustedOrigins: trustedOrigins(app.get(ConfigService)),
  });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3001);
}
await bootstrap();
