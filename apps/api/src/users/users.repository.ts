import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { normalizeEmail } from './normalize-email.js';
import type { Identity, NewExternalUser, NewUser, User } from './user.js';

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

  create(user: NewUser): Promise<User> {
    return this.insert(user);
  }

  /** Creates the user, already verified, and links the identity, or does neither. */
  createExternal({ identity, ...profile }: NewExternalUser): Promise<User> {
    return this.insert({
      ...profile,
      emailVerifiedAt: new Date(),
      identities: { create: identity },
    });
  }

  private async insert({
    email,
    birthDate,
    ...data
  }: Omit<Prisma.UserCreateInput, 'birthDate'> & {
    birthDate: string;
  }): Promise<User> {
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

  async findByIdentity({ provider, subject }: Identity): Promise<User | null> {
    const row = await this.prisma.userIdentity.findUnique({
      where: { provider_subject: { provider, subject } },
      select: { user: { select: userSelect } },
    });
    return row && toUser(row.user);
  }

  /** Does nothing when the identity is already linked, as when two callbacks race. */
  async linkIdentity(userId: string, identity: Identity): Promise<void> {
    await this.prisma.userIdentity.createMany({
      data: { ...identity, userId },
      skipDuplicates: true,
    });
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
