import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { MarkNotificationsReadInput, NotificationsList } from '@repo/contracts';
import { markNotificationsReadSchema } from '@repo/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.ts';
import { runEffect } from '../../common/effect/run.ts';
import { NotificationsService } from './notifications.service.ts';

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

@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
  ) {}

  @Get()
  list(@Req() request: AuthenticatedRequest): Promise<NotificationsList> {
    const userId = requireUserId(request);
    return runEffect(this.notificationsService.list(userId));
  }

  @Post('read')
  @HttpCode(HttpStatus.OK)
  async markRead(
    @Body(new ZodValidationPipe(markNotificationsReadSchema))
    input: MarkNotificationsReadInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<{ success: true }> {
    const userId = requireUserId(request);
    await runEffect(this.notificationsService.markRead(userId, input.ids));
    return { success: true };
  }
}
