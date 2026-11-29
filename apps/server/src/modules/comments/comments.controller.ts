import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import type { FastifyRequest } from 'fastify';
import type {
  CommentResponse,
  CommentsList,
  CreateCommentInput,
} from '@repo/contracts';
import { createCommentInputSchema } from '@repo/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.ts';
import { runEffect } from '../../common/effect/run.ts';
import { CommentsService } from './comments.service.ts';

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

@Controller('api/v1')
export class CommentsController {
  constructor(
    @Inject(CommentsService) private readonly commentsService: CommentsService,
  ) {}

  @AllowAnonymous()
  @Get('posts/:postId/comments')
  list(@Param('postId') postId: string): Promise<CommentsList> {
    return runEffect(this.commentsService.list(postId));
  }

  @Post('posts/:postId/comments')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Param('postId') postId: string,
    @Body(new ZodValidationPipe(createCommentInputSchema)) input: CreateCommentInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<CommentResponse> {
    const userId = requireUserId(request);
    const comment = await runEffect(
      this.commentsService.create(userId, postId, input),
    );
    return { comment };
  }

  @Delete('comments/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    const userId = requireUserId(request);
    await runEffect(this.commentsService.remove(id, userId));
  }
}
