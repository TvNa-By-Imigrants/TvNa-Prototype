import { describe, expect, it } from 'vitest';
import {
  createUploadSignatureInputSchema,
  isCloudinaryImageUrl,
  uploadSignatureResponseSchema,
  verifyUploadInputSchema,
  verifyUploadResponseSchema,
} from '../src/index.ts';

describe('uploads contract', () => {
  it('accepts only the fixed upload purposes', () => {
    expect(createUploadSignatureInputSchema.safeParse({ purpose: 'post' }).success).toBe(true);
    expect(createUploadSignatureInputSchema.safeParse({ purpose: 'avatar' }).success).toBe(true);
    expect(createUploadSignatureInputSchema.safeParse({ purpose: 'video' }).success).toBe(false);
  });

  it('rejects client-chosen folders, public IDs, and extra fields', () => {
    expect(
      createUploadSignatureInputSchema.safeParse({
        purpose: 'post',
        folder: 'evil',
        publicId: 'chosen',
      }).success,
    ).toBe(false);
  });

  it('validates signature responses without an API secret field', () => {
    const params = {
      public_id: 'tvna/uploads/post/owner/id',
      timestamp: '1700000000',
      allowed_formats: 'jpg,jpeg,png,webp',
      overwrite: 'false',
      signature: 'sig',
    };
    const result = uploadSignatureResponseSchema.safeParse({
      uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
      cloudName: 'demo',
      apiKey: 'key',
      params,
      publicId: params.public_id,
      uploadReceipt: 'receipt.token',
    });
    expect(result.success).toBe(true);
  });

  it('validates verified and not-ready verify responses', () => {
    expect(
      verifyUploadResponseSchema.safeParse({
        status: 'verified',
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/a.png',
      }).success,
    ).toBe(true);
    expect(verifyUploadResponseSchema.safeParse({ status: 'not_ready' }).success).toBe(true);
    expect(verifyUploadResponseSchema.safeParse({ status: 'pending' }).success).toBe(false);
  });

  it('requires a non-empty upload receipt on verify', () => {
    expect(verifyUploadInputSchema.safeParse({ uploadReceipt: 'abc' }).success).toBe(true);
    expect(verifyUploadInputSchema.safeParse({ uploadReceipt: '  ' }).success).toBe(false);
    expect(
      verifyUploadInputSchema.safeParse({ uploadReceipt: 'abc', extra: true }).success,
    ).toBe(false);
  });

  it('recognizes only Cloudinary image upload URLs', () => {
    expect(
      isCloudinaryImageUrl('https://res.cloudinary.com/demo/image/upload/v1/a.webp'),
    ).toBe(true);
    expect(isCloudinaryImageUrl('https://example.com/a.webp')).toBe(false);
    expect(isCloudinaryImageUrl('data:image/png;base64,AAAA')).toBe(false);
  });
});
