import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { normalizeEmail } from './normalize-email.js';
import type { NewUser, User } from './user.js';

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  emailVerifiedAt: true,
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create({ email, birthDate, ...data }: NewUser): Promise<User> {
    try {
      const row = await this.prisma.user.create({
        data: {
          ...data,
          email: normalizeEmail(email),
          birthDate: new Date(birthDate), // a date alone is midnight UTC, as Prisma reads @db.Date
        },
        select: userSelect,
      });
      return toUser(row);
    } catch (error) {
      // The unique index decides, so two simultaneous sign-ups can't both pass.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });
    return row && toUser(row);
  }

  /** For password sign-in only: the one place the hash leaves this class. */
  async findCredentials(
    email: string,
  ): Promise<{ user: User; passwordHash: string | null } | null> {
    const row = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
      select: { ...userSelect, passwordHash: true },
    });
    if (!row) {
      return null;
    }
    const { passwordHash, ...user } = row;
    return { user: toUser(user), passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id },
      data: { passwordHash },
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
      select: userSelect,
    });
    return row && toUser(row);
  }

  /** False when `email` is no longer the user's address: an old link verifies nothing. */
  async markEmailVerified(id: string, email: string): Promise<boolean> {
    const { count } = await this.prisma.user.updateMany({
      where: { id, email: normalizeEmail(email) },
      data: { emailVerifiedAt: new Date() },
    });
    return count === 1;
  }
}

function toUser({ emailVerifiedAt, ...user }: UserRow): User {
  return { ...user, emailVerified: emailVerifiedAt !== null };
}
