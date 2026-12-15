import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { UsersRepository } from './../src/users/users.repository.js';

const oldPassword = 'correct horse battery';
const newPassword = 'a brand new password';

describe('Password reset (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mailbox = new InMemoryMailTransport();
  const emails: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(() => mailbox.clear());

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);
  const signIn = (email: string, password: string) =>
    post('/auth/sign-in', { email, password });
  const newEmail = () => {
    const email = `${randomUUID()}@test.io`;
    emails.push(email);
    return email;
  };
  const profile = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    birthDate: '1990-12-10',
  };
  const createUser = async ({ verified = true } = {}) => {
    const users = app.get(UsersRepository);
    const user = await users.create({
      ...profile,
      email: newEmail(),
      passwordHash: await app.get(PasswordHasher).hash(oldPassword),
    });
    if (verified) {
      await users.markEmailVerified(user.id, user.email);
    }
    return user;
  };
  /** Asks for a link and reads its token from the email, which goes out after the answer. */
  const requestToken = async (email: string) => {
    mailbox.clear();
    await post('/auth/password/forgot', { email }).expect(202);
    return vi.waitFor(() =>
      mailbox
        .assertSent({ to: email.toLowerCase() })
        .link('/redefinir-senha')
        .searchParams.get('token'),
    );
  };

  it('sets a new password once, and signs out whoever was signed in', async () => {
    const { email } = await createUser();
    const session = await signIn(email, oldPassword).expect(200);
    const token = await requestToken(email.toUpperCase());

    // A refused password doesn't use the link up.
    await post('/auth/password/reset', { token, password: 'short' }).expect(
      400,
    );
    await post('/auth/password/reset', { token, password: newPassword }).expect(
      204,
    );

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', session.get('Set-Cookie')![0])
      .expect(401);
    await signIn(email, oldPassword).expect(401);
    await signIn(email, newPassword).expect(200);

    const { body } = await post('/auth/password/reset', {
      token,
      password: 'yet another password',
    }).expect(400);
    expect(body).toMatchObject({ errorCode: 'invalid_link' });
  });

  it('refuses an expired link', async () => {
    const { id, email } = await createUser();
    const token = await requestToken(email);
    await prisma.emailToken.updateMany({
      where: { userId: id },
      data: { expiresAt: new Date(0) },
    });
    await post('/auth/password/reset', { token, password: newPassword }).expect(
      400,
    );
    await signIn(email, oldPassword).expect(200);
  });

  it('verifies the address, which the link proved', async () => {
    const { email } = await createUser({ verified: false });
    const token = await requestToken(email);
    await post('/auth/password/reset', { token, password: newPassword }).expect(
      204,
    );
    await signIn(email, newPassword).expect(200);
  });

  it('gives a first password to an account created with Google', async () => {
    const { email } = await app.get(UsersRepository).createExternal({
      ...profile,
      email: newEmail(),
      identity: { provider: 'google', subject: randomUUID() },
    });
    const token = await requestToken(email);
    await post('/auth/password/reset', { token, password: newPassword }).expect(
      204,
    );
    await signIn(email, newPassword).expect(200);
  });

  it('answers an unknown address alike, sending nothing', async () => {
    const { email } = await createUser();
    const unknown = await post('/auth/password/forgot', {
      email: newEmail(),
    }).expect(202);
    const known = await post('/auth/password/forgot', { email }).expect(202);
    expect(unknown.body).toEqual(known.body);

    // The unknown one was asked first: once the known one's email is out, it would be too.
    await vi.waitFor(() => mailbox.assertSent({ to: email }));
    expect(mailbox.mails).toHaveLength(1);
  });
});
