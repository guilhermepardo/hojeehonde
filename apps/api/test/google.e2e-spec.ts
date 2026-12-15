import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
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

const issuer = 'https://accounts.google.com';
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

/** Google's side: discovery, keys, and an ID token with `claims` for any code. */
function fakeGoogle() {
  let claims: Record<string, unknown> = {};
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const idToken = () => {
    const now = Math.floor(Date.now() / 1000);
    const body = `${encode({ alg: 'RS256', kid: 'k1' })}.${encode({
      iss: issuer,
      aud: 'google-client',
      iat: now,
      exp: now + 300,
      ...claims,
    })}`;
    return `${body}.${sign('sha256', Buffer.from(body), privateKey).toString('base64url')}`;
  };
  const answers: Record<string, () => object> = {
    [`${issuer}/.well-known/openid-configuration`]: () => ({
      issuer,
      authorization_endpoint: `${issuer}/auth`,
      token_endpoint: `${issuer}/token`,
      jwks_uri: `${issuer}/jwks`,
    }),
    [`${issuer}/jwks`]: () => ({
      keys: [
        {
          ...publicKey.export({ format: 'jwk' }),
          kid: 'k1',
          alg: 'RS256',
          use: 'sig',
        },
      ],
    }),
    [`${issuer}/token`]: () => ({
      access_token: 'access',
      token_type: 'Bearer',
      expires_in: 300,
      id_token: idToken(),
    }),
  };
  const fetch = (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : input.toString();
    const answer = answers[url];
    return Promise.resolve(
      answer ? Response.json(answer()) : new Response(null, { status: 404 }),
    );
  };
  return {
    fetch,
    willAssert: (next: Record<string, unknown>) => {
      claims = next;
    },
  };
}

describe('Google sign-in (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const google = fakeGoogle();
  const emails: string[] = [];

  beforeAll(async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(google.fetch);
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
    vi.restoreAllMocks();
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.pendingGoogleSignUp.deleteMany();
    await prisma.oidcLogin.deleteMany();
    await app.close();
  });

  const newPerson = () => {
    const email = `${randomUUID()}@test.io`;
    emails.push(email);
    return {
      sub: randomUUID(),
      email,
      email_verified: true,
      given_name: 'Ada',
      family_name: 'Lovelace',
    };
  };
  const cookieNamed = (response: request.Response, name: string) =>
    response
      .get('Set-Cookie')
      ?.find((cookie) => cookie.startsWith(`__Host-${name}=`));
  /** The whole round trip, as a browser without other cookies makes it. */
  const signInAs = async (claims: Record<string, unknown>) => {
    const start = await request(app.getHttpServer())
      .get('/auth/google')
      .expect(302);
    const { searchParams } = new URL(start.headers.location);
    expect(searchParams.get('redirect_uri')).toBe(
      'http://localhost:3000/api/auth/google/callback',
    );
    google.willAssert({ nonce: searchParams.get('nonce'), ...claims });
    const path = `/auth/google/callback?code=code&state=${searchParams.get('state')}`;
    const cookie = cookieNamed(start, 'oidc_tx')!;
    const finish = () =>
      request(app.getHttpServer()).get(path).set('Cookie', cookie).expect(302);
    return { response: await finish(), finish };
  };
  const me = (response: request.Response) =>
    request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookieNamed(response, 'sid') ?? '');
  const completeSignUp = (response: request.Response, body: object) =>
    request(app.getHttpServer())
      .post('/auth/google/sign-up')
      .set('Cookie', cookieNamed(response, 'google_sign_up') ?? '')
      .send(body);
  const form = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    birthDate: '1990-12-10',
  };

  it('asks a new person for their birth date, creates the account, then signs in directly', async () => {
    const person = newPerson();
    const { response } = await signInAs(person);
    expect(response.headers.location).toBe('/cadastro/google');
    expect(cookieNamed(response, 'sid')).toBeUndefined();
    expect(
      await prisma.user.findUnique({ where: { email: person.email } }),
    ).toBeNull();

    await request(app.getHttpServer())
      .get('/auth/google/sign-up')
      .set('Cookie', cookieNamed(response, 'google_sign_up')!)
      .expect(200, {
        email: person.email,
        firstName: 'Ada',
        lastName: 'Lovelace',
      });
    const minor = `${new Date().getFullYear() - 17}-01-01`;
    await completeSignUp(response, { ...form, birthDate: minor }).expect(400);

    // The address is Google's, whatever the body says.
    const created = await completeSignUp(response, {
      ...form,
      email: 'someone-else@test.io',
    }).expect(201);
    expect(created.body).toMatchObject({
      email: person.email,
      emailVerified: true,
    });
    await me(created).expect(200, created.body);
    await completeSignUp(response, form).expect(404); // used up

    // Google's subject identifies the account, even after the address changes there.
    const { response: again } = await signInAs({
      ...person,
      email: newPerson().email,
    });
    expect(again.headers.location).toBe('/');
    await me(again).expect(200, created.body);
  });

  it('refuses to complete a sign-up without its cookie', async () => {
    await request(app.getHttpServer()).get('/auth/google/sign-up').expect(404);
    await request(app.getHttpServer())
      .post('/auth/google/sign-up')
      .send(form)
      .expect(404);
  });

  const createPasswordUser = (email: string) =>
    app
      .get(UsersRepository)
      .create({ ...form, email, passwordHash: 'not-a-real-hash' });

  it('links Google to the account with the same verified address', async () => {
    const person = newPerson();
    const user = await createPasswordUser(person.email);
    await app.get(UsersRepository).markEmailVerified(user.id, person.email);

    const { response } = await signInAs(person);
    expect(response.headers.location).toBe('/');
    const { body } = await me(response).expect(200);
    expect(body).toMatchObject({ id: user.id });
  });

  it('refuses an account whose address was never confirmed, which anyone could have created', async () => {
    const person = newPerson();
    await createPasswordUser(person.email);

    const { response } = await signInAs(person);
    expect(response.headers.location).toBe('/entrar?erro=email-nao-confirmado');
    expect(cookieNamed(response, 'sid')).toBeUndefined();
  });

  it('refuses an address Google did not verify', async () => {
    const { response } = await signInAs({
      ...newPerson(),
      email_verified: false,
    });
    expect(response.headers.location).toBe('/entrar?erro=google');
  });

  it('accepts a callback once, and only in the browser that started it', async () => {
    const { finish } = await signInAs(newPerson());
    expect((await finish()).headers.location).toBe('/entrar?erro=google');

    const forged = await request(app.getHttpServer())
      .get('/auth/google/callback?code=code&state=forged')
      .expect(302);
    expect(forged.headers.location).toBe('/entrar?erro=google');
  });

  it('goes back to sign-in without an error when the person cancels at Google', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/google/callback?error=access_denied&state=any')
      .expect(302);
    expect(response.headers.location).toBe('/entrar');
  });
});
