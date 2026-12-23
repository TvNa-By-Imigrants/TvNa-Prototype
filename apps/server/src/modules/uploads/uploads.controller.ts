import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type {
  UploadSignatureResponse,
  VerifyUploadResponse,
} from '@repo/contracts';
import { runEffect } from '../../common/effect/run.ts';
import { UploadsService } from './uploads.service.ts';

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

@Controller('api/v1/uploads')
export class UploadsController {
  constructor(
    @Inject(UploadsService) private readonly uploadsService: UploadsService,
  ) {}

  @Post('signature')
  @HttpCode(HttpStatus.OK)
  async createSignature(
    @Body() input: unknown,
    @Req() request: AuthenticatedRequest,
  ): Promise<UploadSignatureResponse> {
    const userId = requireUserId(request);
    return runEffect(this.uploadsService.createSignature(userId, input));
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verify(
    @Body() input: unknown,
    @Req() request: AuthenticatedRequest,
  ): Promise<VerifyUploadResponse> {
    const userId = requireUserId(request);
    return runEffect(this.uploadsService.verifyUpload(userId, input));
  }
}
