import { Module } from '@nestjs/common';
import { EventImagesController } from './event-images.controller.js';
import { EventImagesRepository } from './event-images.repository.js';
import { EventImagesService } from './event-images.service.js';
import { SafeSearchService } from './safe-search.service.js';

@Module({
  controllers: [EventImagesController],
  providers: [EventImagesService, EventImagesRepository, SafeSearchService],
})
export class EventImagesModule {}
