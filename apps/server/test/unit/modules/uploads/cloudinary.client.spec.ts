import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  resource: vi.fn(),
  sign: vi.fn(() => 'client-signature'),
}));

vi.mock('cloudinary', () => ({
  v2: {
    api: { resource: sdk.resource },
    utils: { api_sign_request: sdk.sign },
  },
}));

import {
  CloudinaryClient,
  CloudinaryProviderError,
} from '../../../../src/modules/uploads/cloudinary.client.ts';

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('CLOUDINARY_CLOUD_NAME', 'demo');
  vi.stubEnv('CLOUDINARY_API_KEY', 'key');
  vi.stubEnv('CLOUDINARY_API_SECRET', 'secret');
  vi.stubEnv('CLOUDINARY_URL', '');
  sdk.resource.mockReset();
  sdk.sign.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('CloudinaryClient', () => {
  it('signs upload params with the configured API secret', () => {
    const client = new CloudinaryClient();
    const params = {
      public_id: 'tvna/uploads/post/owner/id',
      timestamp: '1',
      allowed_formats: 'jpg,jpeg,png,webp',
      overwrite: 'false',
    };

    expect(client.signUploadParams(params)).toBe('client-signature');
    expect(sdk.sign).toHaveBeenCalledWith(params, 'secret');
  });

  it('fetches image upload metadata with server-side credentials', async () => {
    const resource = { public_id: 'tvna/uploads/post/owner/id' };
    sdk.resource.mockResolvedValueOnce(resource);
    const client = new CloudinaryClient();

    await expect(client.fetchImageResource('tvna/uploads/post/owner/id')).resolves.toBe(
      resource,
    );
    expect(sdk.resource).toHaveBeenCalledWith('tvna/uploads/post/owner/id', {
      resource_type: 'image',
      type: 'upload',
      cloud_name: 'demo',
      api_key: 'key',
      api_secret: 'secret',
    });
  });

  it('returns null when Cloudinary reports a missing resource', async () => {
    sdk.resource.mockRejectedValueOnce({ error: { http_code: 404 } });
    const client = new CloudinaryClient();

    await expect(client.fetchImageResource('missing')).resolves.toBeNull();
  });

  it('wraps other provider failures without exposing provider details', async () => {
    sdk.resource.mockRejectedValueOnce({
      error: { http_code: 401, message: 'invalid credentials secret' },
    });
    const client = new CloudinaryClient();

    const failure = await client.fetchImageResource('id').catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(CloudinaryProviderError);
    expect((failure as CloudinaryProviderError).httpCode).toBe(401);
    expect((failure as Error).message).not.toContain('secret');
  });

  it('fails fast in production when configuration is missing', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLOUDINARY_CLOUD_NAME', '');
    vi.stubEnv('CLOUDINARY_API_KEY', '');
    vi.stubEnv('CLOUDINARY_API_SECRET', '');

    expect(() => new CloudinaryClient()).toThrow('Cloudinary configuration');
  });

  it('allows local runs without provider configuration', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CLOUDINARY_CLOUD_NAME', '');
    vi.stubEnv('CLOUDINARY_API_KEY', '');
    vi.stubEnv('CLOUDINARY_API_SECRET', '');

    const client = new CloudinaryClient();
    expect(client.settings).toBeNull();
    expect(() => client.signUploadParams({})).toThrow('Cloudinary configuration');
  });
});
