import { Module } from '@nestjs/common';
import { CloudinaryClient } from './cloudinary.client.ts';
import { UploadsController } from './uploads.controller.ts';
import { UploadsService } from './uploads.service.ts';

@Module({
  controllers: [UploadsController],
  providers: [UploadsService, CloudinaryClient],
  exports: [UploadsService, CloudinaryClient],
})
export class UploadsModule {}
