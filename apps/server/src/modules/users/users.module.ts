import { Module } from '@nestjs/common';
import { AppAuthModule } from '../auth/auth.module.ts';
import { UploadsModule } from '../uploads/uploads.module.ts';
import { AppUsersService } from './users.service.ts';
import { UsersController } from './users.controller.ts';
import { UsersProfileController } from './users-profile.controller.ts';

@Module({
  imports: [AppAuthModule, UploadsModule],
  controllers: [UsersController, UsersProfileController],
  providers: [AppUsersService],
  exports: [AppUsersService],
})
export class UsersModule {}
