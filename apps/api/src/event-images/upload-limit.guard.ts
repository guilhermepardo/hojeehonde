import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import {
  hours,
  InjectThrottlerStorage,
  ThrottlerException,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import type { Request } from 'express';
import type { User } from '../users/user.js';

export const UPLOADS_PER_HOUR = 20;

/**
 * Limits uploads per user, because each one is a paid check. The global ThrottlerGuard can't:
 * it runs before authentication, so it only knows the IP address.
 */
@Injectable()
export class UploadLimitGuard implements CanActivate {
  constructor(
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context
      .switchToHttp()
      .getRequest<Request & { user: User }>();
    const { isBlocked } = await this.storage.increment(
      `event-images:${user.id}`,
      hours(1),
      UPLOADS_PER_HOUR,
      hours(1),
      'event-images',
    );
    if (isBlocked) {
      throw new ThrottlerException();
    }
    return true;
  }
}
