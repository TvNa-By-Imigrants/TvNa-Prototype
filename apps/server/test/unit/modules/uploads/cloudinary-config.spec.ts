import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCloudinaryConfig } from '../../../../src/modules/uploads/cloudinary-config.ts';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('loadCloudinaryConfig', () => {
  it('accepts the three individual variables', () => {
    const result = loadCloudinaryConfig({
      CLOUDINARY_CLOUD_NAME: ' demo ',
      CLOUDINARY_API_KEY: 'key',
      CLOUDINARY_API_SECRET: 'secret',
    });

    expect(result).toEqual({
      configured: true,
      settings: { cloudName: 'demo', apiKey: 'key', apiSecret: 'secret' },
    });
  });

  it('accepts CLOUDINARY_URL when no individual variables are set', () => {
    const result = loadCloudinaryConfig({
      CLOUDINARY_URL: 'cloudinary://key:secret@demo',
    });

    expect(result).toEqual({
      configured: true,
      settings: { cloudName: 'demo', apiKey: 'key', apiSecret: 'secret' },
    });
  });

  it('accepts percent-encoded credentials in CLOUDINARY_URL', () => {
    const result = loadCloudinaryConfig({
      CLOUDINARY_URL: 'cloudinary://key%3A1:secret%2F2@demo',
    });

    expect(result).toEqual({
      configured: true,
      settings: { cloudName: 'demo', apiKey: 'key:1', apiSecret: 'secret/2' },
    });
  });

  it('accepts both forms only when they match', () => {
    const matching = loadCloudinaryConfig({
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: 'key',
      CLOUDINARY_API_SECRET: 'secret',
      CLOUDINARY_URL: 'cloudinary://key:secret@demo',
    });
    expect(matching.configured).toBe(true);

    const conflicting = loadCloudinaryConfig({
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: 'key',
      CLOUDINARY_API_SECRET: 'secret',
      CLOUDINARY_URL: 'cloudinary://key:other@demo',
    });
    expect(conflicting).toEqual({ configured: false, reason: 'invalid' });
  });

  it('rejects incomplete individual configuration even with a URL', () => {
    expect(
      loadCloudinaryConfig({
        CLOUDINARY_CLOUD_NAME: 'demo',
        CLOUDINARY_URL: 'cloudinary://key:secret@demo',
      }),
    ).toEqual({ configured: false, reason: 'invalid' });
  });

  it.each(['http://key:secret@demo', 'cloudinary://key@demo', 'not a url'])(
    'rejects invalid CLOUDINARY_URL %j',
    (value) => {
      expect(loadCloudinaryConfig({ CLOUDINARY_URL: value })).toEqual({
        configured: false,
        reason: 'invalid',
      });
    },
  );

  it('reports missing configuration when nothing is set', () => {
    expect(loadCloudinaryConfig({})).toEqual({ configured: false, reason: 'missing' });
  });
});
