import { randomUUID } from 'node:crypto';
import { INestApplication, ServiceUnavailableException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import { getDiskToken, InMemoryDisk, StorageDisk } from '@nestjs/storage';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { EventImagesRepository } from './../src/event-images/event-images.repository.js';
import { SafeSearchService } from './../src/event-images/safe-search.service.js';
import { UPLOADS_PER_HOUR } from './../src/event-images/upload-limit.guard.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { PUBLIC_DISK } from './../src/storage/storage.config.js';
import { UsersRepository } from './../src/users/users.repository.js';

const password = 'correct horse battery';

describe('Event images (e2e)', () => {
  let app: INestApplication<App>;
  let image: Buffer;
  const emails: string[] = [];
  const privateDisk = new InMemoryDisk({
    signedUrls: { baseUrl: 'http://files.test', keys: ['k'.repeat(32)] },
  });
  const publicDisk = new InMemoryDisk();
  const isAppropriate = vi.fn<SafeSearchService['isAppropriate']>();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(MailTransport)
      .useValue(new InMemoryMailTransport())
      .overrideProvider(StorageDisk)
      .useValue(privateDisk)
      .overrideProvider(getDiskToken(PUBLIC_DISK))
      .useValue(publicDisk)
      .overrideProvider(SafeSearchService)
      .useValue({ isAppropriate })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    image = await sharp({
      create: { width: 2000, height: 1000, channels: 3, background: '#c33' },
    })
      .jpeg()
      .toBuffer();
  });

  beforeEach(() => {
    privateDisk.clear();
    isAppropriate.mockReset().mockResolvedValue(true);
  });

  afterEach(() => expect(publicDisk.keys()).toEqual([]));

  afterAll(async () => {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  const signIn = async () => {
    const email = `${randomUUID()}@test.io`;
    emails.push(email);
    const users = app.get(UsersRepository);
    const { id } = await users.create({
      firstName: 'Ada',
      lastName: 'Lovelace',
      birthDate: '1990-12-10',
      email,
      passwordHash: await app.get(PasswordHasher).hash(password),
    });
    await users.markEmailVerified(id, email);
    const response = await request(app.getHttpServer())
      .post('/auth/sign-in')
      .send({ email, password })
      .expect(200);
    return { id, cookie: response.get('Set-Cookie')![0] };
  };
  const post = (cookie: string) =>
    request(app.getHttpServer()).post('/event-images').set('Cookie', cookie);

  const get = (cookie: string, id: string) =>
    request(app.getHttpServer())
      .get(`/event-images/${id}`)
      .set('Cookie', cookie);
  const recordsOf = (user: { id: string }) =>
    app
      .get(PrismaService)
      .eventImage.findMany({ where: { uploadedBy: user.id } });

  it('stores an appropriate image privately and records it', async () => {
    const user = await signIn();
    const { body } = await post(user.cookie)
      .attach('image', image, 'flyer.jpg')
      .expect(201);

    expect(body).toMatchObject({ width: 1600, height: 800 });
    const storageKey = `event-images/${body.id}`;
    expect(privateDisk.keys()).toEqual([
      `${storageKey}/1600.webp`,
      `${storageKey}/400.webp`,
    ]);
    expect(new URL(body.url).searchParams.get('key')).toBe(
      `${storageKey}/1600.webp`,
    );
    expect(await recordsOf(user)).toMatchObject([
      { id: body.id, storageKey, width: 1600, height: 800 },
    ]);
  });

  it('shows an image to its owner only', async () => {
    const owner = await signIn();
    const { body } = await post(owner.cookie)
      .attach('image', image, 'flyer.jpg')
      .expect(201);

    const found = await get(owner.cookie, body.id).expect(200);
    expect(found.body).toMatchObject({ id: body.id, width: 1600, height: 800 });
    await get((await signIn()).cookie, body.id).expect(404);
    await get(owner.cookie, 'not-an-id').expect(400);
    await request(app.getHttpServer())
      .get(`/event-images/${body.id}`)
      .expect(401);
  });

  it('keeps no files when the record cannot be saved', async () => {
    const { cookie } = await signIn();
    const create = vi
      .spyOn(app.get(EventImagesRepository), 'create')
      .mockRejectedValueOnce(new Error('database down'));
    await post(cookie).attach('image', image, 'flyer.jpg').expect(500);
    expect(create).toHaveBeenCalled();
    expect(privateDisk.keys()).toEqual([]);
  });

  it('stores nothing when the image is inappropriate', async () => {
    isAppropriate.mockResolvedValue(false);
    const user = await signIn();
    const { body } = await post(user.cookie)
      .attach('image', image, 'flyer.jpg')
      .expect(422);

    expect(body.errorCode).toBe('image_refused');
    expect(privateDisk.keys()).toEqual([]);
    expect(await recordsOf(user)).toEqual([]);
  });

  it('stores nothing when the check is down', async () => {
    isAppropriate.mockRejectedValue(new ServiceUnavailableException());
    const { cookie } = await signIn();
    await post(cookie).attach('image', image, 'flyer.jpg').expect(503);
    expect(privateDisk.keys()).toEqual([]);
  });

  it('refuses strangers, missing files, other types and large files', async () => {
    await request(app.getHttpServer()).post('/event-images').expect(401);
    const { cookie } = await signIn();
    await post(cookie).expect(400);
    await post(cookie)
      .attach('image', Buffer.from('<html></html>'), {
        filename: 'flyer.png',
        contentType: 'image/png',
      })
      .expect(415);
    await post(cookie)
      .attach('image', Buffer.alloc(10 * 1024 * 1024 + 1), 'flyer.png')
      .expect(413);

    expect(isAppropriate).not.toHaveBeenCalled();
    expect(privateDisk.keys()).toEqual([]);
  });

  it('limits uploads per user', async () => {
    const { cookie } = await signIn();
    for (let i = 0; i < UPLOADS_PER_HOUR; i++) {
      await post(cookie).expect(400);
    }
    await post(cookie).expect(429);
    await post((await signIn()).cookie).expect(400);
  });
});
