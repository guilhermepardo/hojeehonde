import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { minutes, SkipThrottle, Throttle } from '@nestjs/throttler';
import type { User } from '../users/user.js';
import { signInSchema, type SignInDto } from './auth.schemas.js';
import { SessionsService } from './sessions.service.js';

@Controller('auth')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Public()
  @Throttle({
    default: { limit: 30, ttl: minutes(15) },
    account: { limit: 5, ttl: minutes(15) },
  })
  @Post('sign-in')
  @HttpCode(200)
  signIn(@Body({ schema: signInSchema }) body: SignInDto) {
    return this.sessions.signIn(body.email, body.password);
  }

  // Public: signing out with an expired session is not an error.
  @Public()
  @Post('sign-out')
  @HttpCode(204)
  async signOut() {
    await this.sessions.signOut();
  }

  // The web server calls it to render pages, for every visitor from one IP address.
  @SkipThrottle()
  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }
}
