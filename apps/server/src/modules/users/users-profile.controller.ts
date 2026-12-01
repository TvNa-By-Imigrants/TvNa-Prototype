import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { runEffect } from '../../common/effect/run.ts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.ts';
import { AppUsersService } from './users.service.ts';
import type { PublicUser, UserProfile } from './users.service.ts';
import { UpdateUserSchema } from './users.schemas.ts';
import type { UpdateUserInput } from './users.schemas.ts';

type AuthenticatedRequest = FastifyRequest & {
  user?: { id?: string } | null;
};

function requireUserId(request: AuthenticatedRequest): string {
  const userId = request.user?.id;
  if (!userId) {
    throw new UnauthorizedException();
  }
  return userId;
}

function toUserProfile(user: PublicUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    handle: user.handle ?? null,
    firstName: user.firstName,
    lastName: user.lastName,
    image: user.image,
    bio: user.bio,
    location: user.location,
    followersCount: 0,
    followingCount: 0,
    createdAt: user.createdAt,
  };
}

@Controller('api/v1/users')
export class UsersProfileController {
  constructor(
    @Inject(AppUsersService) private readonly usersService: AppUsersService,
  ) {}

  @AllowAnonymous()
  @Get(':id/profile')
  async getProfile(
    @Param('id') id: string,
  ): Promise<{ user: UserProfile }> {
    const user = await runEffect(this.usersService.findProfileById(id));
    return { user };
  }

  @Put('me')
  async updateMe(
    @Body(
      new ZodValidationPipe(UpdateUserSchema, {
        forbiddenKeys: ['role', 'email', 'password'],
      }),
    )
    input: UpdateUserInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<{ user: UserProfile }> {
    const userId = requireUserId(request);
    const user = await runEffect(
      this.usersService.update(userId, input, userId),
    );
    return { user: toUserProfile(user) };
  }
}
