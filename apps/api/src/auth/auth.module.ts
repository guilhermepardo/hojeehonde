import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { PrismaEmailTokenStore } from './email-token.store.js';
import {
  EmailVerificationMailer,
  VerifyEmailMail,
} from './email-verification.mailer.js';
import { GoogleAccountResolver } from './google-account.resolver.js';
import { GoogleController } from './google.controller.js';
import { GoogleSignUpService } from './google-sign-up.service.js';
import { PrismaOidcStateStore } from './oidc-state.store.js';
import { RegistrationController } from './registration.controller.js';
import { RegistrationService } from './registration.service.js';
import { SessionAuth } from './session-auth.provider.js';
import { PrismaSessionStore } from './session.store.js';
import { SessionsController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  imports: [UsersModule],
  controllers: [RegistrationController, SessionsController, GoogleController],
  providers: [
    RegistrationService,
    SessionsService,
    SessionAuth,
    EmailVerificationMailer,
    VerifyEmailMail,
    PrismaEmailTokenStore,
    PrismaSessionStore,
    GoogleAccountResolver,
    GoogleSignUpService,
    PrismaOidcStateStore,
  ],
})
export class AuthModule {}
