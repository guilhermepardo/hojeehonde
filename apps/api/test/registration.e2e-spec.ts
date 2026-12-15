import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import {
  InMemoryMailTransport,
  MailSmtpError,
  MailTransport,
} from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

const password = 'correct horse battery';
const person = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  birthDate: '1990-12-10',
  password,
};

describe('Registration (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mailbox = new InMemoryMailTransport();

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

  beforeEach(async () => {
    mailbox.clear();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    // Rows left behind would make a later migration with a required column fail.
    await prisma.user.deleteMany();
    await app.close();
  });

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);
  const newEmail = () => `${randomUUID()}@test.io`;
  const tokenSentTo = (email: string) =>
    mailbox
      .assertSent({ to: email })
      .link('/verificar-email')
      .searchParams.get('token');
  const findUser = (email: string) =>
    prisma.user.findUniqueOrThrow({ where: { email } });

  it('signs up unverified, then verifies with the emailed link', async () => {
    const email = newEmail();

    const { body } = await post('/auth/sign-up', { ...person, email }).expect(
      201,
    );
    expect(body).toEqual({ email, verificationEmailSent: true });
    const created = await findUser(email);
    expect(created).toMatchObject({
      firstName: 'Ada',
      lastName: 'Lovelace',
      birthDate: new Date('1990-12-10'),
      emailVerifiedAt: null,
    });
    expect(created.passwordHash).not.toContain(password);

    await post('/auth/email/verify', { token: tokenSentTo(email) }).expect(
      200,
      { email },
    );
    expect((await findUser(email)).emailVerifiedAt).toBeInstanceOf(Date);
  });

  it('accepts a link once, even when used twice at the same time', async () => {
    const email = newEmail();
    await post('/auth/sign-up', { ...person, email }).expect(201);
    const token = tokenSentTo(email);

    const responses = await Promise.all([
      post('/auth/email/verify', { token }),
      post('/auth/email/verify', { token }),
    ]);
    const statuses = responses.map(({ status }) => status);
    expect(statuses).toEqual(expect.arrayContaining([200, 400]));
  });

  it('refuses an expired link', async () => {
    const email = newEmail();
    await post('/auth/sign-up', { ...person, email }).expect(201);
    await prisma.emailToken.updateMany({ data: { expiresAt: new Date(0) } });

    await post('/auth/email/verify', { token: tokenSentTo(email) }).expect(400);
    expect((await findUser(email)).emailVerifiedAt).toBeNull();
  });

  it('refuses an address already registered, whatever its case', async () => {
    const email = newEmail();
    await post('/auth/sign-up', { ...person, email }).expect(201);
    await post('/auth/sign-up', {
      ...person,
      email: email.toUpperCase(),
    }).expect(409);
  });

  it.each([
    { email: 'not-an-email' },
    { password: 'short' },
    { password: undefined },
    { firstName: '   ' },
    { lastName: undefined },
    { birthDate: undefined },
    { birthDate: '1990-02-30' },
    { birthDate: `${new Date().getFullYear() - 17}-01-01` }, // 17 at most
  ])('refuses an invalid sign-up: %o', async (invalid) => {
    await post('/auth/sign-up', {
      ...person,
      email: newEmail(),
      ...invalid,
    }).expect(400);
  });

  it('keeps the account when the email fails, and sends the link again on request', async () => {
    const email = newEmail();
    // Permanent, so the mailer doesn't retry it.
    mailbox.failNext(
      new MailSmtpError('RCPT TO', { code: 550, text: 'User unknown' }),
    );
    const { body } = await post('/auth/sign-up', { ...person, email }).expect(
      201,
    );
    expect(body).toEqual({ email, verificationEmailSent: false });

    await post('/auth/email/resend', { email }).expect(202);
    await post('/auth/email/verify', { token: tokenSentTo(email) }).expect(200);
  });

  it('answers a resend alike, sending nothing, for unknown and verified addresses', async () => {
    const email = newEmail();
    await post('/auth/sign-up', { ...person, email }).expect(201);
    await post('/auth/email/verify', { token: tokenSentTo(email) }).expect(200);
    mailbox.clear();

    await post('/auth/email/resend', { email }).expect(202);
    await post('/auth/email/resend', { email: newEmail() }).expect(202);
    mailbox.assertNotSent();
  });
});
