import {
  Body,
  Controller,
  Get,
  HttpException,
  Logger,
  Post,
  Query,
  Redirect,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OidcService, Public } from '@nestjs/authentication';
import { hours, minutes, SkipThrottle, Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { secureCookies } from '../config/origins.js';
import { googleSignUpSchema, type GoogleSignUpDto } from './auth.schemas.js';
import { GoogleSignUpRequired } from './google-account.resolver.js';
import {
  GOOGLE_SIGN_UP_TTL_MS,
  GoogleSignUpService,
} from './google-sign-up.service.js';

/**
 * Sign-in and sign-up with Google. The browser itself opens the two GET routes that redirect,
 * so their failures go to a page of the web app, not to a JSON answer.
 */
@Public()
@Controller('auth/google')
export class GoogleController {
  private readonly logger = new Logger(GoogleController.name);
  private readonly cookieName: string;
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly oidc: OidcService,
    private readonly signUps: GoogleSignUpService,
    config: ConfigService<Env, true>,
  ) {
    const secure = secureCookies(config);
    this.cookieName = secure ? '__Host-google_sign_up' : 'google_sign_up';
    this.cookieOptions = { httpOnly: true, sameSite: 'lax', path: '/', secure };
  }

  @Throttle({ default: { limit: 30, ttl: minutes(15) } })
  @Get()
  @Redirect()
  async start() {
    try {
      return await this.oidc.start('google');
    } catch (error) {
      return this.failure(error);
    }
  }

  @Get('callback')
  @Redirect()
  async callback(
    @Query() query: Record<string, unknown>,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      return await this.oidc.finish('google', query);
    } catch (error) {
      if (error instanceof GoogleSignUpRequired) {
        const token = await this.signUps.begin(error.profile);
        res.cookie(this.cookieName, token, {
          ...this.cookieOptions,
          maxAge: GOOGLE_SIGN_UP_TTL_MS,
        });
        return { url: '/cadastro/google' };
      }
      // The person pressed "Cancel" at Google.
      if (query.error === 'access_denied') {
        return { url: '/entrar' };
      }
      return this.failure(error);
    }
  }

  // The web server calls it to render the page, for every visitor from one IP address.
  @SkipThrottle()
  @Get('sign-up')
  pendingSignUp(@Req() req: Request) {
    return this.signUps.find(this.signUpToken(req));
  }

  @Throttle({ default: { limit: 10, ttl: hours(1) } })
  @Post('sign-up')
  async signUp(
    @Body({ schema: googleSignUpSchema }) body: GoogleSignUpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.signUps.complete(this.signUpToken(req), body);
    res.clearCookie(this.cookieName, this.cookieOptions);
    return user;
  }

  private signUpToken(req: Request): string | undefined {
    const prefix = `${this.cookieName}=`;
    return req.headers.cookie
      ?.split('; ')
      .find((cookie) => cookie.startsWith(prefix))
      ?.slice(prefix.length);
  }

  private failure(error: unknown) {
    if (!(error instanceof HttpException) || error.getStatus() >= 500) {
      this.logger.error(
        'Google sign-in failed',
        error instanceof Error ? error.stack : error,
      );
      return { url: '/entrar?erro=google' };
    }
    this.logger.warn(`Google sign-in refused: ${error.message}`);
    return {
      url:
        error.errorCode === 'email_unverified'
          ? '/entrar?erro=email-nao-confirmado'
          : '/entrar?erro=google',
    };
  }
}
