import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { OptionalAuth } from '@thallesp/nestjs-better-auth';
import type { FastifyRequest } from 'fastify';
import type { FollowStatus, FollowToggleResponse } from '@repo/contracts';
import { runEffect } from '../../common/effect/run.ts';
import { FollowsService } from './follows.service.ts';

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

@Controller('api/v1/users')
export class FollowsController {
  constructor(
    @Inject(FollowsService) private readonly followsService: FollowsService,
  ) {}

  @OptionalAuth()
  @Get(':id/follow-status')
  status(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<FollowStatus> {
    return runEffect(this.followsService.status(id, request.user?.id));
  }

  @Post(':id/follow')
  @HttpCode(HttpStatus.OK)
  toggle(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<FollowToggleResponse> {
    const userId = requireUserId(request);
    return runEffect(this.followsService.toggle(userId, id));
  }
}
