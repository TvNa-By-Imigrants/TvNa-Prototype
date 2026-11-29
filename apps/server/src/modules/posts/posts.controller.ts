import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AllowAnonymous, OptionalAuth } from '@thallesp/nestjs-better-auth';
import type {
  CreatePostInput,
  PaginatedPosts,
  PostLikeResponse,
  PostResponse,
  PostShareResponse,
} from '@repo/contracts';
import { createPostInputSchema } from '@repo/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.ts';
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

  @OptionalAuth()
  @Get()
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Req() request?: AuthenticatedRequest,
  ): Promise<PaginatedPosts> {
    return runEffect(
      this.postsService.list(
        {
          page: page !== undefined ? Number(page) : undefined,
          limit: limit !== undefined ? Number(limit) : undefined,
        },
        request?.user?.id,
      ),
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new ZodValidationPipe(createPostInputSchema)) input: CreatePostInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<PostResponse> {
    const userId = requireUserId(request);
    const post = await runEffect(this.postsService.create(userId, input));
    return { post };
  }

  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  async toggleLike(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<PostLikeResponse> {
    const userId = requireUserId(request);
    return runEffect(this.postsService.toggleLike(id, userId));
  }

  @Get('following')
  async listFollowing(
    @Req() request: AuthenticatedRequest,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedPosts> {
    const userId = requireUserId(request);
    return runEffect(
      this.postsService.listFollowing(userId, {
        page: page !== undefined ? Number(page) : undefined,
        limit: limit !== undefined ? Number(limit) : undefined,
      }),
    );
  }

  @OptionalAuth()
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

  @AllowAnonymous()
  @Post(':id/share')
  @HttpCode(HttpStatus.OK)
  async share(@Param('id') id: string): Promise<PostShareResponse> {
    return runEffect(this.postsService.recordShare(id));
  }
}
