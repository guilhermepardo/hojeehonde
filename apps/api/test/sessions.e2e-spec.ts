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

const password = 'correct horse battery';

describe('Sessions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const emails: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(MailTransport)
      .useValue(new InMemoryMailTransport())
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  const createUser = async ({ verified = true } = {}) => {
    const email = `${randomUUID()}@test.io`;
    emails.push(email);
    const users = app.get(UsersRepository);
    const user = await users.create({
      firstName: 'Ada',
      lastName: 'Lovelace',
      birthDate: '1990-12-10',
      email,
      passwordHash: await app.get(PasswordHasher).hash(password),
    });
    if (verified) {
      await users.markEmailVerified(user.id, email);
    }
    return { ...user, emailVerified: verified };
  };
  const signIn = (email: string, secret = password) =>
    request(app.getHttpServer())
      .post('/auth/sign-in')
      .send({ email, password: secret });
  const cookieOf = (response: request.Response) =>
    response.get('Set-Cookie')![0];
  const me = (cookie: string) =>
    request(app.getHttpServer()).get('/auth/me').set('Cookie', cookie);

  it('signs in, reads the user, and signs out for good', async () => {
    const user = await createUser();

    const response = await signIn(user.email.toUpperCase()).expect(200, user);
    const cookie = cookieOf(response);
    expect(cookie).toMatch(/^__Host-sid=.+HttpOnly/);
    expect(cookie).toContain('Secure');
    await me(cookie).expect(200, user);

    await request(app.getHttpServer())
      .post('/auth/sign-out')
      .set('Cookie', cookie)
      .expect(204);
    await me(cookie).expect(401);
  });

  it('answers a wrong password and an unknown email alike', async () => {
    const { email } = await createUser();
    const wrong = await signIn(email, 'not the password').expect(401);
    const unknown = await signIn(`${randomUUID()}@test.io`).expect(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.get('Set-Cookie')).toBeUndefined();
  });

  it('refuses an unverified address, and says so only with the right password', async () => {
    const { email } = await createUser({ verified: false });

    const { body, headers } = await signIn(email).expect(403);
    expect(body).toMatchObject({ errorCode: 'email_unverified' });
    expect(headers['set-cookie']).toBeUndefined();
    await signIn(email, 'not the password').expect(401);
  });

  it("refuses a sign-in posted from another site's page", async () => {
    const { email } = await createUser();
    const response = await signIn(email)
      .set('Origin', 'https://evil.example')
      .expect(403);
    expect(response.get('Set-Cookie')).toBeUndefined();
  });

  it('ends an expired session, and one whose user is gone', async () => {
    const expired = await createUser();
    const expiredCookie = cookieOf(await signIn(expired.email));
    await prisma.session.updateMany({
      where: { userId: expired.id },
      data: { expiresAt: new Date(0) },
    });
    await me(expiredCookie).expect(401);

    const deleted = await createUser();
    const deletedCookie = cookieOf(await signIn(deleted.email));
    await prisma.user.delete({ where: { id: deleted.id } });
    await me(deletedCookie).expect(401);
  });
});
