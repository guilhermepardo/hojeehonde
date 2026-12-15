import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type OidcStateStore,
  type OidcTransaction,
} from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';

type OidcLoginRow = Pick<
  OidcTransaction,
  'state' | 'provider' | 'codeVerifier' | 'createdAt' | 'expiresAt'
> & { nonce: string | null; redirectTo: string | null };

/** Keeps sign-ins under way at a provider in PostgreSQL, so they survive a restart. */
@Injectable()
export class PrismaOidcStateStore implements OidcStateStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ oidcStates: this });
  }

  async saveOidcState(transaction: OidcTransaction): Promise<void> {
    if (transaction.link) {
      // Dropping it would turn "connect this account" into a plain sign-in.
      throw new Error('Link flows have no columns in oidc_logins');
    }
    const { state, provider, nonce, codeVerifier, redirectTo } = transaction;
    const { createdAt, expiresAt } = transaction;
    await this.prisma.oidcLogin.create({
      data: {
        state,
        provider,
        nonce,
        codeVerifier,
        redirectTo,
        createdAt,
        expiresAt,
      },
    });
    // With the rate limit on starting one, dropping expired ones keeps the table bounded.
    await this.prisma.oidcLogin.deleteMany({
      where: { expiresAt: { lte: createdAt } },
    });
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    // One DELETE … RETURNING: of several concurrent callbacks, one gets the row.
    const [row] = await this.prisma.$queryRaw<OidcLoginRow[]>`
      DELETE FROM oidc_logins WHERE state = ${state}
      RETURNING state, provider, nonce, code_verifier AS "codeVerifier",
        redirect_to AS "redirectTo", created_at AS "createdAt", expires_at AS "expiresAt"`;
    return (
      row && {
        ...row,
        nonce: row.nonce ?? undefined,
        redirectTo: row.redirectTo ?? undefined,
      }
    );
  }
}
