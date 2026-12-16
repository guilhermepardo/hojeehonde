import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const imageSelect = {
  id: true,
  storageKey: true,
  width: true,
  height: true,
} satisfies Prisma.EventImageSelect;

export type EventImage = Prisma.EventImageGetPayload<{
  select: typeof imageSelect;
}>;

@Injectable()
export class EventImagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(image: EventImage & { uploadedBy: string }): Promise<EventImage> {
    return this.prisma.eventImage.create({ data: image, select: imageSelect });
  }

  /** Null for someone else's image too. */
  findOwned(uploadedBy: string, id: string): Promise<EventImage | null> {
    return this.prisma.eventImage.findFirst({
      where: { id, uploadedBy },
      select: imageSelect,
    });
  }
}
