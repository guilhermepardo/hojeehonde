import { randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { StorageDisk } from '@nestjs/storage';
import {
  EventImagesRepository,
  type EventImage,
} from './event-images.repository.js';
import { processImage } from './process-image.js';
import { SafeSearchService } from './safe-search.service.js';

export interface EventImageResponse {
  id: string;
  width: number;
  height: number;
  /** Temporary links to the private files: ask again rather than store them. */
  url: string;
  thumbnailUrl: string;
}

const largeKey = (folder: string) => `${folder}/1600.webp`;
const smallKey = (folder: string) => `${folder}/400.webp`;

@Injectable()
export class EventImagesService {
  private readonly logger = new Logger(EventImagesService.name);

  constructor(
    private readonly safeSearch: SafeSearchService,
    private readonly privateDisk: StorageDisk,
    private readonly images: EventImagesRepository,
  ) {}

  /** Nothing is stored, in the bucket or the database, unless every step succeeds. */
  async upload(userId: string, original: Buffer): Promise<EventImageResponse> {
    const { large, small, width, height } = await processImage(original);

    // Checks the very pixels that are stored. Throws when it can't tell.
    if (!(await this.safeSearch.isAppropriate(large))) {
      throw new UnprocessableEntityException('This image cannot be accepted', {
        errorCode: 'image_refused',
      });
    }

    const id = randomUUID();
    const storageKey = `event-images/${id}`;
    try {
      await this.store(storageKey, large, small);
      const image = await this.images.create({
        id,
        storageKey,
        width,
        height,
        uploadedBy: userId,
      });
      return await this.toResponse(image);
    } catch (error) {
      await this.discard(storageKey);
      throw error;
    }
  }

  async findOne(userId: string, id: string): Promise<EventImageResponse> {
    const image = await this.images.findOwned(userId, id);
    if (!image) {
      throw new NotFoundException('Image not found');
    }
    return this.toResponse(image);
  }

  private async store(folder: string, large: Buffer, small: Buffer) {
    const options = { contentType: 'image/webp' };
    // Waits for both even when one fails, so discarding can't run before a late write.
    const results = await Promise.allSettled([
      this.privateDisk.put(largeKey(folder), large, options),
      this.privateDisk.put(smallKey(folder), small, options),
    ]);
    const failure = results.find(({ status }) => status === 'rejected');
    if (failure) {
      throw (failure as PromiseRejectedResult).reason;
    }
  }

  private async discard(folder: string) {
    try {
      await this.privateDisk.delete(largeKey(folder));
      await this.privateDisk.delete(smallKey(folder));
    } catch (error) {
      this.logger.error(`Could not delete the files under ${folder}`, error);
    }
  }

  private async toResponse({
    id,
    storageKey,
    width,
    height,
  }: EventImage): Promise<EventImageResponse> {
    const [url, thumbnailUrl] = await Promise.all(
      [largeKey(storageKey), smallKey(storageKey)].map((key) =>
        this.privateDisk.signedUrl(key, { expiresIn: '1h' }),
      ),
    );
    return { id, width, height, url, thumbnailUrl };
  }
}
