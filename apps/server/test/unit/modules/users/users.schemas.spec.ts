import { describe, expect, it } from 'vitest';
import {
  UpdateAuthUserSchema,
  UpdateUserSchema,
} from '../../../../src/modules/users/users.schemas.ts';

describe('UpdateUserSchema', () => {
  it('accepts explicit avatar removal and profile bio/location updates', () => {
    expect(
      UpdateUserSchema.safeParse({
        image: null,
        bio: 'A profile bio',
        location: 'Phnom Penh',
      }).success,
    ).toBe(true);
  });

  it('accepts a verified Cloudinary image replacement with its receipt', () => {
    expect(
      UpdateUserSchema.safeParse({
        image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/a.png',
        imageUploadReceipt: 'receipt.signature',
      }).success,
    ).toBe(true);
  });

  it('rejects image writes without a receipt or with unsupported URLs', () => {
    expect(
      UpdateUserSchema.safeParse({
        image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/a.png',
      }).success,
    ).toBe(false);
    expect(
      UpdateUserSchema.safeParse({
        image: 'data:image/png;base64,AAAA',
        imageUploadReceipt: 'receipt.signature',
      }).success,
    ).toBe(false);
    expect(
      UpdateUserSchema.safeParse({
        image: 'https://example.com/a.png',
      }).success,
    ).toBe(false);
  });

  it('rejects a receipt without an image or attached to avatar removal', () => {
    expect(
      UpdateUserSchema.safeParse({ imageUploadReceipt: 'receipt.signature' }).success,
    ).toBe(false);
    expect(
      UpdateUserSchema.safeParse({
        bio: 'Updated bio',
        imageUploadReceipt: 'receipt.signature',
      }).success,
    ).toBe(false);
    expect(
      UpdateUserSchema.safeParse({
        image: null,
        imageUploadReceipt: 'receipt.signature',
      }).success,
    ).toBe(false);
  });

  it('rejects bios longer than 160 characters', () => {
    expect(
      UpdateUserSchema.safeParse({ bio: 'x'.repeat(161) }).success,
    ).toBe(false);
  });

  it('keeps bio and location out of the Better Auth profile update payload', () => {
    expect(UpdateAuthUserSchema.safeParse({ bio: 'A profile bio' }).success).toBe(
      false,
    );
  });
});
