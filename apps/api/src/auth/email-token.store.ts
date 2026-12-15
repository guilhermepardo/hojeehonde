import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
} from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';

/** Keeps the links sent by email in PostgreSQL, so they survive a restart. */
@Injectable()
export class PrismaEmailTokenStore implements EmailTokenStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.prisma.emailToken.create({ data: record });
    // With the per-address rate limit on sending links, dropping expired ones keeps the table bounded.
    await this.prisma.emailToken.deleteMany({
      where: { expiresAt: { lte: record.createdAt } },
    });
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    const row = await this.prisma.emailToken.findFirst({
      where: { id, purpose },
    });
    if (!row) {
      return undefined;
    }
    // Rows are never updated, so the delete alone decides which of several concurrent calls wins.
    const { count } = await this.prisma.emailToken.deleteMany({
      where: { id, purpose },
    });
    if (count === 0) {
      return undefined;
    }
    return { ...row, purpose, fingerprint: row.fingerprint ?? undefined };
  }

  async deleteUserEmailTokens(
    userId: string,
    purpose: EmailTokenPurpose,
  ): Promise<void> {
    await this.prisma.emailToken.deleteMany({ where: { userId, purpose } });
  }
}
