import { Module } from '@nestjs/common';
import { FollowsController } from './follows.controller.ts';
import { FollowsService } from './follows.service.ts';

@Module({
  controllers: [FollowsController],
  providers: [FollowsService],
  exports: [FollowsService],
})
export class FollowsModule {}
