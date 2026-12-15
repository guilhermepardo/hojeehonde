import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  EmailVerificationService,
  PasswordHasher,
} from '@nestjs/authentication';
import type { SignUpDto } from './auth.schemas.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class RegistrationService {
  private readonly logger = new Logger(RegistrationService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  async signUp({ password, ...profile }: SignUpDto) {
    const user = await this.users.create({
      ...profile,
      passwordHash: await this.passwordHasher.hash(password),
    });
    return {
      email: user.email,
      verificationEmailSent: await this.trySendLink(user),
    };
  }

  async verifyEmail(token: string) {
    const verified = await this.emailVerification.verify(token);
    if (!verified) {
      throw new BadRequestException('Invalid or expired link');
    }
    return { email: verified.email };
  }

  /** Does nothing for an unknown or already verified address, and doesn't tell the caller. */
  async resendVerification(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (user && !user.emailVerified) {
      await this.emailVerification.send(user);
    }
  }

  /** The account already exists: a mail server outage must not fail the sign-up, only be reported. */
  private async trySendLink(user: { id: string; email: string }) {
    try {
      await this.emailVerification.send(user);
      return true;
    } catch (error) {
      this.logger.error(
        `Could not send the verification email to user ${user.id}`,
        error instanceof Error ? error.stack : error,
      );
      return false;
    }
  }
}
