import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type MfaState,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import type { Session } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Keeps sessions in PostgreSQL, so a restart signs nobody out. */
@Injectable()
export class PrismaSessionStore implements SessionStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.prisma.session.findUnique({ where: { id } });
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    // `metadata` has no column: the module's `session.metadata` option isn't set.
    const { id, userId, mfa, createdAt, lastActiveAt, expiresAt } = record;
    await this.prisma.session.create({
      data: { id, userId, mfa, createdAt, lastActiveAt, expiresAt },
    });
    await this.prisma.session.deleteMany({
      where: { expiresAt: { lte: createdAt } },
    });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // One conditional write: a session a sign-out deleted stays deleted.
    await this.prisma.session.updateMany({
      where: { id, lastActiveAt: { lt: lastActiveAt } },
      data: { lastActiveAt },
    });
  }

  async deleteSession(id: string): Promise<boolean> {
    const { count } = await this.prisma.session.deleteMany({ where: { id } });
    return count > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.prisma.session.findMany({ where: { userId } });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }
}

function toRecord({ mfa, ...row }: Session): SessionRecord {
  return mfa === null ? row : { ...row, mfa: mfa as MfaState };
}
