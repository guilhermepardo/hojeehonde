import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  OidcAccountResolver,
  type OidcProfile,
} from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';

/** What Google vouched for about someone who has no account yet. */
export interface GoogleProfile {
  subject: string;
  email: string;
  firstName: string;
  lastName: string;
}

/** Thrown to the callback: the account can't exist until its owner gives a birth date. */
export class GoogleSignUpRequired extends Error {
  constructor(readonly profile: GoogleProfile) {
    super('No account for this Google profile yet');
  }
}

/** Finds the user a Google account signs in. */
@Injectable()
export class GoogleAccountResolver extends OidcAccountResolver {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  async resolveUser(profile: OidcProfile) {
    const { provider, subject, email, emailVerified, claims } = profile;
    const linked = await this.users.findByIdentity({ provider, subject });
    if (linked) {
      return linked;
    }
    if (!email || !emailVerified) {
      return null;
    }
    const existing = await this.users.findByEmail(email);
    if (!existing) {
      throw new GoogleSignUpRequired({
        subject,
        email,
        firstName: nameClaim(claims.given_name),
        lastName: nameClaim(claims.family_name),
      });
    }
    // Someone else may have registered this address with a password they know: linking would
    // give them access to the account its real owner uses from now on.
    if (!existing.emailVerified) {
      throw new ForbiddenException('Email address not verified', {
        errorCode: 'email_unverified',
      });
    }
    await this.users.linkIdentity(existing.id, { provider, subject });
    return existing;
  }
}

/** Only a suggestion for the form, which validates what is sent back. */
function nameClaim(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 100) : '';
}
