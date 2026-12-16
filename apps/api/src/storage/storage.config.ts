import { ConfigService } from '@nestjs/config';
import { S3Disk, type StorageModuleOptions } from '@nestjs/storage';
import type { Env } from '../config/env.js';

/** Inject with `@InjectDisk(PUBLIC_DISK)`. The private disk is the default: inject `StorageDisk`. */
export const PUBLIC_DISK = 'public';
export const PRIVATE_DISK = 'private';

/** Two buckets on Cloudflare R2, so a file never becomes public by accident. */
export function createStorageOptions(
  config: ConfigService<Env, true>,
): StorageModuleOptions {
  const r2 = {
    endpoint: config.get('R2_ENDPOINT', { infer: true }),
    region: 'auto',
    credentials: {
      accessKeyId: config.get('R2_ACCESS_KEY_ID', { infer: true }),
      secretAccessKey: config.get('R2_SECRET_ACCESS_KEY', { infer: true }),
    },
  };
  return {
    default: PRIVATE_DISK,
    disks: {
      // Uploaded images, until their event is published: only reachable through signed URLs.
      [PRIVATE_DISK]: new S3Disk({
        ...r2,
        bucket: config.get('R2_PRIVATE_BUCKET', { infer: true }),
      }),
      // Images of published events: anyone can open them under R2_PUBLIC_URL.
      [PUBLIC_DISK]: new S3Disk({
        ...r2,
        bucket: config.get('R2_PUBLIC_BUCKET', { infer: true }),
        publicUrl: config.get('R2_PUBLIC_URL', { infer: true }),
      }),
    },
  };
}
