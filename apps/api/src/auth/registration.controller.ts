import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { hours, minutes, SkipThrottle, Throttle } from '@nestjs/throttler';
import { accountEmail } from './account-email.js';
import {
  resendVerificationSchema,
  signUpSchema,
  verifyEmailSchema,
  type ResendVerificationDto,
  type SignUpDto,
  type VerifyEmailDto,
} from './auth.schemas.js';
import { RegistrationService } from './registration.service.js';

@Public()
@Controller('auth')
export class RegistrationController {
  constructor(private readonly registration: RegistrationService) {}

  // Each sign-up names a new address, so only the limit per IP address applies.
  @SkipThrottle({ account: true })
  @Throttle({ default: { limit: 10, ttl: hours(1) } })
  @Post('sign-up')
  signUp(@Body({ schema: signUpSchema }) body: SignUpDto) {
    return this.registration.signUp(body);
  }

  // A POST from the page the link opens: mail scanners follow GET links and would use the token up.
  @Post('email/verify')
  @HttpCode(200)
  verifyEmail(@Body({ schema: verifyEmailSchema }) body: VerifyEmailDto) {
    return this.registration.verifyEmail(body.token);
  }

  @Throttle({
    default: { limit: 10, ttl: minutes(15) },
    // Per address, from any IP address: nobody can flood someone else's inbox.
    account: { limit: 3, ttl: minutes(15), getTracker: accountEmail },
  })
  @Post('email/resend')
  @HttpCode(202)
  async resendVerification(
    @Body({ schema: resendVerificationSchema }) body: ResendVerificationDto,
  ) {
    await this.registration.resendVerification(body.email);
  }
}
