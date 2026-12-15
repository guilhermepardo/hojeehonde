import { ConfigService } from '@nestjs/config';
import { Storage, StorageDisk, StorageModule } from '@nestjs/storage';
import { Test } from '@nestjs/testing';
import type { Env } from '../config/env.js';
import {
  createStorageOptions,
  PRIVATE_DISK,
  PUBLIC_DISK,
} from './storage.config.js';

describe('createStorageOptions', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let storage: Storage;
  let defaultDisk: StorageDisk;

  beforeEach(async () => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    const config = new ConfigService<Env, true>({
      R2_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
      R2_ACCESS_KEY_ID: 'key-id',
      R2_SECRET_ACCESS_KEY: 'secret',
      R2_PRIVATE_BUCKET: 'test-private',
      R2_PUBLIC_BUCKET: 'test-public',
      R2_PUBLIC_URL: 'https://img.test.io',
    });
    const moduleRef = await Test.createTestingModule({
      imports: [StorageModule.forRoot(createStorageOptions(config))],
    }).compile();
    storage = moduleRef.get(Storage);
    defaultDisk = moduleRef.get(StorageDisk);
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [PRIVATE_DISK, 'test-private'],
    [PUBLIC_DISK, 'test-public'],
  ])('writes the %s disk to the bucket %s', async (name, bucket) => {
    fetchMock.mockResolvedValue(
      new Response(null, { status: 200, headers: { etag: '"1"' } }),
    );

    await storage.disk(name).put('events/1.webp', Buffer.from('image'), {
      contentType: 'image/webp',
    });

    const [input, init] = fetchMock.mock.calls[0];
    const url = new URL(input instanceof Request ? input.url : input);
    expect(init?.method).toBe('PUT');
    expect(`${url.host}${url.pathname}`).toContain(bucket);
    expect(url.host).toContain('account.r2.cloudflarestorage.com');
  });

  it('keeps files private unless the public disk is named', () => {
    expect(defaultDisk).toBe(storage.disk(PRIVATE_DISK));
    expect(() => defaultDisk.url('events/1.webp')).toThrow('publicUrl');
  });

  it('builds public URLs under R2_PUBLIC_URL', () => {
    expect(storage.disk(PUBLIC_DISK).url('events/1.webp')).toBe(
      'https://img.test.io/events/1.webp',
    );
  });
});
