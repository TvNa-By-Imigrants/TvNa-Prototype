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
import type { FastifyRequest } from 'fastify';
import type {
  PostLikeResponse,
  PostResponse,
  PostShareResponse,
} from '@repo/contracts';
import { runEffect } from '../../common/effect/run.ts';
import { PostsService } from './posts.service.ts';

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

@Controller('api/v1/posts')
export class PostsController {
  constructor(
    @Inject(PostsService) private readonly postsService: PostsService,
  ) {}

  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  async toggleLike(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<PostLikeResponse> {
    const userId = requireUserId(request);
    return runEffect(this.postsService.toggleLike(id, userId));
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<PostResponse> {
    const post = await runEffect(
      this.postsService.getById(id, request.user?.id),
    );
    return { post };
  }

  @Post(':id/share')
  @HttpCode(HttpStatus.OK)
  async share(@Param('id') id: string): Promise<PostShareResponse> {
    return runEffect(this.postsService.recordShare(id));
  }
}
