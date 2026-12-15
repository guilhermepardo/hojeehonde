import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
} from '@nestjs/common';
import { PasswordResetService, Public } from '@nestjs/authentication';
import { minutes, Throttle } from '@nestjs/throttler';
import { accountEmail } from './account-email.js';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordDto,
  type ResetPasswordDto,
} from './auth.schemas.js';

@Public()
@Controller('auth/password')
export class PasswordResetController {
  constructor(private readonly passwordReset: PasswordResetService) {}

  /** Answers every address alike, before looking the account up. */
  @Throttle({
    default: { limit: 10, ttl: minutes(15) },
    // Per address, from any IP address: nobody can flood someone else's inbox.
    account: { limit: 3, ttl: minutes(15), getTracker: accountEmail },
  })
  @Post('forgot')
  @HttpCode(202)
  forgot(@Body({ schema: forgotPasswordSchema }) body: ForgotPasswordDto) {
    this.passwordReset.request(body.email);
  }

  /** Also signs the user out everywhere, and verifies the address: the link proved it. */
  @Throttle({ default: { limit: 10, ttl: minutes(15) } })
  @Post('reset')
  @HttpCode(204)
  async reset(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
    const done = await this.passwordReset.reset(body.token, body.password);
    if (!done) {
      throw new BadRequestException('Invalid or expired link', {
        errorCode: 'invalid_link',
      });
    }
  }
}
