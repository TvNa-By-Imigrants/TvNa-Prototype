import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller.ts';
import { PostsService } from './posts.service.ts';
import { UploadsModule } from '../uploads/uploads.module.ts';

@Module({
  imports: [UploadsModule],
  controllers: [PostsController],
  providers: [PostsService],
  exports: [PostsService],
})
export class PostsModule {}
