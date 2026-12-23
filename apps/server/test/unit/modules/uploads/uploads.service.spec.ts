import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SIGNATURE_RATE_LIMIT_MAX,
  SIGNATURE_RATE_LIMIT_WINDOW_MS,
  VERIFY_RATE_LIMIT_MAX,
  VERIFY_RATE_LIMIT_WINDOW_MS,
  UploadsService,
} from '../../../../src/modules/uploads/uploads.service.ts';
import type { CloudinaryClient } from '../../../../src/modules/uploads/cloudinary.client.ts';
import { runEffect, runEffectResult } from '../../../support/effect-test.ts';

const NOW_MS = Date.UTC(2026, 0, 1, 0, 0, 0);
const SECRET = 'test-receipt-secret';
const SETTINGS = {
  cloudName: 'demo-cloud',
  apiKey: 'test-api-key',
  apiSecret: 'cloudinary-api-secret',
};

function createHarness(settings: typeof SETTINGS | null = SETTINGS) {
  const fetchImageResource = vi.fn();
  const signUploadParams = vi.fn(() => 'signed-params');
  const cloudinary = {
    settings,
    fetchImageResource,
    signUploadParams,
  } as unknown as CloudinaryClient;
  return {
    service: new UploadsService(cloudinary),
    fetchImageResource,
    signUploadParams,
  };
}

async function failureOf<A, E>(effect: import('effect').Effect.Effect<A, E, never>): Promise<E> {
  const result = await runEffectResult(effect);
  if (result._tag === 'Success') throw new Error('Expected failure');
  return result.failure;
}

function resourceFor(
  publicId: string,
  format = 'png',
  overrides: Record<string, unknown> = {},
) {
  const folder = publicId.slice(0, publicId.lastIndexOf('/'));
  return {
    public_id: publicId,
    format,
    resource_type: 'image',
    type: 'upload',
    version: 42,
    folder,
    secure_url: `https://res.cloudinary.com/${SETTINGS.cloudName}/image/upload/v42/${publicId}.${format}`,
    ...overrides,
  };
}

let nowSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  nowSpy = vi.spyOn(Date, 'now').mockReturnValue(NOW_MS);
  vi.stubEnv('BETTER_AUTH_SECRET', SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function issuePostSignature(service: UploadsService, userId = 'user-1') {
  return runEffect(service.createSignature(userId, { purpose: 'post' }));
}

describe('UploadsService.createSignature', () => {
  it('returns signed upload parameters without exposing secrets', async () => {
    const { service, signUploadParams } = createHarness();

    const result = await issuePostSignature(service);

    expect(result).toMatchObject({
      uploadUrl: 'https://api.cloudinary.com/v1_1/demo-cloud/image/upload',
      cloudName: 'demo-cloud',
      apiKey: 'test-api-key',
      params: {
        allowed_formats: 'jpg,jpeg,png,webp',
        overwrite: 'false',
        timestamp: String(NOW_MS / 1000),
        signature: 'signed-params',
      },
    });
    expect(result.publicId).toMatch(/^tvna\/uploads\/post\/[0-9a-f]{32}\/[0-9a-f-]+$/);
    expect(result.params.public_id).toBe(result.publicId);
    expect(result.uploadReceipt).toContain('.');
    expect(JSON.stringify(result)).not.toContain(SETTINGS.apiSecret);
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(signUploadParams).toHaveBeenCalledWith({
      public_id: result.publicId,
      timestamp: String(NOW_MS / 1000),
      allowed_formats: 'jpg,jpeg,png,webp',
      overwrite: 'false',
    });
  });

  it.each([
    { purpose: 'video' },
    { purpose: 'post', folder: 'client/folder' },
    { purpose: 'post', publicId: 'client-id' },
    {},
  ])('rejects client-selected or missing parameters %j', async (input) => {
    const { service, signUploadParams } = createHarness();

    const failure = await failureOf(service.createSignature('user-1', input));

    expect(failure).toMatchObject({ code: 'VALIDATION_ERROR', statusCode: 400 });
    expect(signUploadParams).not.toHaveBeenCalled();
  });

  it('fails with UPLOAD_NOT_CONFIGURED when Cloudinary settings are missing', async () => {
    const { service } = createHarness(null);

    const failure = await failureOf(
      service.createSignature('user-1', { purpose: 'post' }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_NOT_CONFIGURED', statusCode: 503 });
  });

  it('fails with UPLOAD_NOT_CONFIGURED when the receipt secret is missing', async () => {
    vi.stubEnv('BETTER_AUTH_SECRET', '');
    const { service } = createHarness();

    const failure = await failureOf(
      service.createSignature('user-1', { purpose: 'post' }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_NOT_CONFIGURED', statusCode: 503 });
  });

  it('rate limits signature issuance per user and resets after the window', async () => {
    const { service } = createHarness();

    for (let index = 0; index < SIGNATURE_RATE_LIMIT_MAX; index += 1) {
      await issuePostSignature(service);
    }
    const failure = await failureOf(
      service.createSignature('user-1', { purpose: 'post' }),
    );
    expect(failure).toMatchObject({ code: 'RATE_LIMITED', statusCode: 429 });

    nowSpy.mockReturnValue(NOW_MS + SIGNATURE_RATE_LIMIT_WINDOW_MS);
    await expect(issuePostSignature(service)).resolves.toMatchObject({
      uploadUrl: expect.stringContaining('/image/upload'),
    });
  });
});

describe('UploadsService.verifyUpload', () => {
  it('rate limits verification calls per user while allowing a normal 10-photo post', async () => {
    const { service, fetchImageResource } = createHarness();
    const signatures: Awaited<ReturnType<typeof issuePostSignature>>[] = [];
    for (let index = 0; index < 10; index += 1) {
      signatures.push(await issuePostSignature(service));
    }
    fetchImageResource.mockImplementation(async (publicId: string) =>
      resourceFor(publicId),
    );

    for (const signature of signatures) {
      const resource = resourceFor(signature.publicId);
      await expect(
        runEffect(
          service.verifyUpload('user-1', {
            uploadReceipt: signature.uploadReceipt,
          }),
        ),
      ).resolves.toEqual({
        status: 'verified',
        secureUrl: resource.secure_url,
      });
      await expect(
        runEffect(
          service.verifyForWrite('user-1', {
            purpose: 'post',
            secureUrl: resource.secure_url,
            uploadReceipt: signature.uploadReceipt,
          }),
        ),
      ).resolves.toMatchObject({ secureUrl: resource.secure_url });
    }

    const first = signatures[0]!;
    for (let count = 20; count < VERIFY_RATE_LIMIT_MAX; count += 1) {
      await runEffect(
        service.verifyUpload('user-1', {
          uploadReceipt: first.uploadReceipt,
        }),
      );
    }
    const failure = await failureOf(
      service.verifyUpload('user-1', {
        uploadReceipt: first.uploadReceipt,
      }),
    );
    expect(failure).toMatchObject({ code: 'RATE_LIMITED', statusCode: 429 });

    const writeFailure = await failureOf(
      service.verifyForWrite('user-1', {
        purpose: 'post',
        secureUrl: resourceFor(first.publicId).secure_url,
        uploadReceipt: first.uploadReceipt,
      }),
    );
    expect(writeFailure).toMatchObject({
      code: 'RATE_LIMITED',
      statusCode: 429,
    });

    nowSpy.mockReturnValue(NOW_MS + VERIFY_RATE_LIMIT_WINDOW_MS);
    await expect(
      runEffect(
        service.verifyUpload('user-1', {
          uploadReceipt: first.uploadReceipt,
        }),
      ),
    ).resolves.toMatchObject({ status: 'verified' });
  });

  it('returns the canonical URL for a verified uploaded asset', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service);
    const resource = resourceFor(signature.publicId);
    fetchImageResource.mockResolvedValueOnce(resource);

    const result = await runEffect(
      service.verifyUpload('user-1', { uploadReceipt: signature.uploadReceipt }),
    );

    expect(result).toEqual({
      status: 'verified',
      secureUrl: resource.secure_url,
    });
    expect(fetchImageResource).toHaveBeenCalledWith(signature.publicId);
  });

  it('returns not_ready when the asset has not reached Cloudinary yet', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service);
    fetchImageResource.mockResolvedValueOnce(null);

    const result = await runEffect(
      service.verifyUpload('user-1', { uploadReceipt: signature.uploadReceipt }),
    );

    expect(result).toEqual({ status: 'not_ready' });
  });

  it('maps provider request failures to UPSTREAM_UNAVAILABLE', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service);
    fetchImageResource.mockRejectedValueOnce(new Error('network down'));

    const failure = await failureOf(
      service.verifyUpload('user-1', { uploadReceipt: signature.uploadReceipt }),
    );

    expect(failure).toMatchObject({
      code: 'UPSTREAM_UNAVAILABLE',
      statusCode: 502,
    });
    expect(failure.message).not.toContain(SECRET);
    expect(failure.message).not.toContain(SETTINGS.apiSecret);
  });

  it.each([
    ['video resource', { resource_type: 'video' }, 'UPLOAD_INVALID_FORMAT'],
    ['non-upload type', { type: 'fetch' }, 'UPLOAD_INVALID_FORMAT'],
    ['GIF format', { format: 'gif' }, 'UPLOAD_INVALID_FORMAT'],
    ['foreign folder', { folder: 'tvna/uploads/post/other-owner' }, 'UPLOAD_INVALID_ASSET'],
    ['foreign asset folder', { asset_folder: 'tvna/uploads/avatar/other' }, 'UPLOAD_INVALID_ASSET'],
    ['mismatched public ID', { public_id: 'tvna/uploads/post/owner/other' }, 'UPLOAD_INVALID_ASSET'],
    ['mismatched secure URL', { secure_url: 'https://example.com/image.png' }, 'UPLOAD_INVALID_ASSET'],
    ['missing version', { version: undefined }, 'UPSTREAM_INVALID_RESPONSE'],
  ])('rejects %s from provider metadata', async (_label, overrides, code) => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service);
    fetchImageResource.mockResolvedValueOnce(
      resourceFor(signature.publicId, 'png', overrides),
    );

    const failure = await failureOf(
      service.verifyUpload('user-1', { uploadReceipt: signature.uploadReceipt }),
    );

    expect(failure).toMatchObject({ code });
  });

  it('rejects tampered, expired, and cross-user receipts', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service, 'user-1');
    fetchImageResource.mockResolvedValue(resourceFor(signature.publicId));

    const tampered = await failureOf(
      service.verifyUpload('user-1', { uploadReceipt: `${signature.uploadReceipt}x` }),
    );
    expect(tampered).toMatchObject({ code: 'UPLOAD_RECEIPT_INVALID', statusCode: 400 });

    const crossUser = await failureOf(
      service.verifyUpload('user-2', { uploadReceipt: signature.uploadReceipt }),
    );
    expect(crossUser).toMatchObject({ code: 'UPLOAD_RECEIPT_INVALID' });

    nowSpy.mockReturnValue(NOW_MS + 24 * 60 * 60 * 1000 + 1000);
    const expired = await failureOf(
      service.verifyUpload('user-1', { uploadReceipt: signature.uploadReceipt }),
    );
    expect(expired).toMatchObject({ code: 'UPLOAD_RECEIPT_INVALID' });
    expect(fetchImageResource).not.toHaveBeenCalled();
  });
});

describe('UploadsService.verifyForWrite', () => {
  it('verifies a matching post receipt and URL', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service, 'user-1');
    const resource = resourceFor(signature.publicId);
    fetchImageResource.mockResolvedValueOnce(resource);

    const asset = await runEffect(
      service.verifyForWrite('user-1', {
        purpose: 'post',
        secureUrl: resource.secure_url,
        uploadReceipt: signature.uploadReceipt,
      }),
    );

    expect(asset).toMatchObject({ secureUrl: resource.secure_url });
  });

  it('rejects cross-purpose receipts', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service, 'user-1');
    fetchImageResource.mockResolvedValueOnce(resourceFor(signature.publicId));

    const failure = await failureOf(
      service.verifyForWrite('user-1', {
        purpose: 'avatar',
        secureUrl: resourceFor(signature.publicId).secure_url,
        uploadReceipt: signature.uploadReceipt,
      }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_RECEIPT_INVALID', statusCode: 400 });
    expect(fetchImageResource).not.toHaveBeenCalled();
  });

  it('rejects a valid receipt presented with a different URL', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service, 'user-1');
    const resource = resourceFor(signature.publicId);
    fetchImageResource.mockResolvedValueOnce(resource);

    const failure = await failureOf(
      service.verifyForWrite('user-1', {
        purpose: 'post',
        secureUrl: 'https://res.cloudinary.com/demo-cloud/image/upload/v42/other.png',
        uploadReceipt: signature.uploadReceipt,
      }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_RECEIPT_INVALID', statusCode: 400 });
  });

  it('rejects when the asset does not exist at write time', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service, 'user-1');
    fetchImageResource.mockResolvedValueOnce(null);

    const failure = await failureOf(
      service.verifyForWrite('user-1', {
        purpose: 'post',
        secureUrl: resourceFor(signature.publicId).secure_url,
        uploadReceipt: signature.uploadReceipt,
      }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_INVALID_ASSET', statusCode: 400 });
  });

  it('surfaces provider failures as UPSTREAM_UNAVAILABLE', async () => {
    const { service, fetchImageResource } = createHarness();
    const signature = await issuePostSignature(service, 'user-1');
    fetchImageResource.mockRejectedValueOnce(new Error('provider error'));

    const failure = await failureOf(
      service.verifyForWrite('user-1', {
        purpose: 'post',
        secureUrl: resourceFor(signature.publicId).secure_url,
        uploadReceipt: signature.uploadReceipt,
      }),
    );

    expect(failure).toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', statusCode: 502 });
  });
});
