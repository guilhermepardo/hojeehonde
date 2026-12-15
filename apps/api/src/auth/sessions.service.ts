import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class SessionsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly signInService: SignInService,
  ) {}

  /** Starts a session, whose cookie goes on the current response. */
  async signIn(email: string, password: string): Promise<User> {
    const user = await this.verifyCredentials(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    // Only after the password: nobody else learns that the address is unverified.
    if (!user.emailVerified) {
      throw new ForbiddenException({
        statusCode: 403,
        message: 'Email address not verified',
        errorCode: 'email_unverified',
      });
    }
    await this.signInService.signIn(user.id, { method: 'password' });
    return user;
  }

  /** Ends this browser's session, if it has one. */
  async signOut(): Promise<void> {
    await this.signInService.signOut();
  }

  private async verifyCredentials(email: string, password: string) {
    const found = await this.users.findCredentials(email);
    // With no account, verify() checks a dummy hash: the time taken doesn't reveal who is registered.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found?.passwordHash) {
      return null;
    }
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(password),
      );
    }
    return found.user;
  }
}
