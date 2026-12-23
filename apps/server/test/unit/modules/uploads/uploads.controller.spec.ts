import { Effect } from 'effect';
import { UnauthorizedException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { UploadsController } from '../../../../src/modules/uploads/uploads.controller.ts';

function createController() {
  const uploadsService = {
    createSignature: vi.fn(),
    verifyUpload: vi.fn(),
  };
  const controller = new UploadsController(uploadsService as never);
  const authenticatedRequest = {
    user: { id: 'user-1' },
  } as unknown as FastifyRequest & { user: { id?: string } | null };
  const guestRequest = { user: null } as unknown as FastifyRequest & {
    user: { id?: string } | null;
  };
  return { controller, uploadsService, authenticatedRequest, guestRequest };
}

describe('UploadsController', () => {
  it('issues a signature for the authenticated user', async () => {
    const { controller, uploadsService, authenticatedRequest } = createController();
    const response = {
      uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
      cloudName: 'demo',
      apiKey: 'key',
      params: {
        public_id: 'id',
        timestamp: '1',
        allowed_formats: 'jpg,jpeg,png,webp',
        overwrite: 'false',
        signature: 'sig',
      },
      publicId: 'id',
      uploadReceipt: 'receipt.sig',
    };
    uploadsService.createSignature.mockReturnValue(Effect.succeed(response));

    const result = await controller.createSignature(
      { purpose: 'post' },
      authenticatedRequest,
    );

    expect(result).toEqual(response);
    expect(uploadsService.createSignature).toHaveBeenCalledWith('user-1', {
      purpose: 'post',
    });
  });

  it('rejects signature requests without an authenticated user', async () => {
    const { controller, uploadsService, guestRequest } = createController();

    await expect(
      controller.createSignature({ purpose: 'post' }, guestRequest),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(uploadsService.createSignature).not.toHaveBeenCalled();
  });

  it('verifies an upload for the authenticated user', async () => {
    const { controller, uploadsService, authenticatedRequest } = createController();
    uploadsService.verifyUpload.mockReturnValue(
      Effect.succeed({ status: 'not_ready' }),
    );

    const result = await controller.verify(
      { uploadReceipt: 'receipt.sig' },
      authenticatedRequest,
    );

    expect(result).toEqual({ status: 'not_ready' });
    expect(uploadsService.verifyUpload).toHaveBeenCalledWith('user-1', {
      uploadReceipt: 'receipt.sig',
    });
  });

  it('rejects verify requests without an authenticated user', async () => {
    const { controller, uploadsService, guestRequest } = createController();

    await expect(
      controller.verify({ uploadReceipt: 'receipt.sig' }, guestRequest),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(uploadsService.verifyUpload).not.toHaveBeenCalled();
  });
});
