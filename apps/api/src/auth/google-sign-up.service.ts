import { createHash, randomBytes } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { SignInService } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import type { GoogleSignUpDto } from './auth.schemas.js';
import type { GoogleProfile } from './google-account.resolver.js';

export const GOOGLE_SIGN_UP_TTL_MS = 30 * 60 * 1000;

/** Holds what Google vouched for until the person completes the sign-up. */
@Injectable()
export class GoogleSignUpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersRepository,
    private readonly signInService: SignInService,
  ) {}

  /** Returns the token that completes the sign-up, for this browser's cookie. */
  async begin(profile: GoogleProfile): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    await this.prisma.pendingGoogleSignUp.create({
      data: {
        ...profile,
        id: hash(token),
        expiresAt: new Date(now + GOOGLE_SIGN_UP_TTL_MS),
      },
    });
    await this.prisma.pendingGoogleSignUp.deleteMany({
      where: { expiresAt: { lte: new Date(now) } },
    });
    return token;
  }

  /** What the form shows. */
  async find(token: string | undefined) {
    const { email, firstName, lastName } = await this.pending(token);
    return { email, firstName, lastName };
  }

  /** Creates the account and starts a session, whose cookie goes on the current response. */
  async complete(
    token: string | undefined,
    profile: GoogleSignUpDto,
  ): Promise<User> {
    const { id, email, subject } = await this.pending(token);
    // Unique indexes on the address and the identity refuse a second, simultaneous request.
    const user = await this.users.createExternal({
      ...profile,
      email,
      identity: { provider: 'google', subject },
    });
    await this.prisma.pendingGoogleSignUp.deleteMany({ where: { id } });
    await this.signInService.signIn(user.id, { method: 'oidc:google' });
    return user;
  }

  private async pending(token: string | undefined) {
    const row = token
      ? await this.prisma.pendingGoogleSignUp.findFirst({
          where: { id: hash(token), expiresAt: { gt: new Date() } },
        })
      : null;
    if (!row) {
      throw new NotFoundException('Unknown or expired sign-up');
    }
    return row;
  }
}

function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
