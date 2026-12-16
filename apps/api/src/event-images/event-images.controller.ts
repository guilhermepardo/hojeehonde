import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { EventImagesService } from './event-images.service.js';
import { UploadLimitGuard } from './upload-limit.guard.js';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

@Controller('event-images')
export class EventImagesController {
  constructor(private readonly images: EventImagesService) {}

  // Kept in memory, never on disk: a refused image must leave nothing behind.
  @Post()
  @UseGuards(UploadLimitGuard)
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  upload(
    @CurrentUser() user: User,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Attach the image as the "image" field', {
        errorCode: 'image_missing',
      });
    }
    return this.images.upload(user.id, file.buffer);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: User,
    @Param('id', { schema: z.uuid() }) id: string,
  ) {
    return this.images.findOne(user.id, id);
  }
}
