import { describe, expect, it } from 'vitest';
import {
  UPLOAD_RECEIPT_TTL_SECONDS,
  signUploadReceipt,
  verifyUploadReceipt,
  type SignUploadReceiptInput,
} from '../../../../src/modules/uploads/upload-receipt.ts';

const secret = 'test-secret';
const now = 1_700_000_000;

function validInput(
  overrides: Partial<SignUploadReceiptInput> = {},
): SignUploadReceiptInput {
  return {
    userId: 'user-1',
    purpose: 'post',
    folder: 'tvna/uploads/post/owner',
    publicId: 'tvna/uploads/post/owner/image-1',
    uploadParams: {
      public_id: 'tvna/uploads/post/owner/image-1',
      timestamp: String(now),
      allowed_formats: 'jpg,jpeg,png,webp',
      overwrite: 'false',
      signature: 'signature',
    },
    iat: now,
    ...overrides,
  };
}

describe('upload receipts', () => {
  it('signs and verifies claims', () => {
    const token = signUploadReceipt(validInput(), secret);

    expect(token.split('.')).toHaveLength(2);
    const result = verifyUploadReceipt(token, secret, now + 10);
    expect(result).toMatchObject({
      ok: true,
      claims: {
        userId: 'user-1',
        purpose: 'post',
        folder: 'tvna/uploads/post/owner',
        publicId: 'tvna/uploads/post/owner/image-1',
        exp: now + UPLOAD_RECEIPT_TTL_SECONDS,
      },
    });
  });

  it('rejects a tampered payload', () => {
    const token = signUploadReceipt(validInput(), secret);
    const [payload, mac] = token.split('.');
    const claims = JSON.parse(Buffer.from(payload!, 'base64url').toString('utf8'));
    claims.publicId = 'tvna/uploads/post/other/image-1';
    const tampered = `${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${mac}`;

    expect(verifyUploadReceipt(tampered, secret, now + 10)).toEqual({ ok: false });
  });

  it('rejects a tampered MAC', () => {
    const token = signUploadReceipt(validInput(), secret);
    const [payload, mac] = token.split('.');
    const tampered = `${payload}.${mac!.slice(0, -2)}aa`;

    expect(verifyUploadReceipt(tampered, secret, now + 10)).toEqual({ ok: false });
  });

  it('rejects a receipt verified with another secret', () => {
    const token = signUploadReceipt(validInput(), secret);

    expect(verifyUploadReceipt(token, 'other-secret', now + 10)).toEqual({ ok: false });
  });

  it('rejects expired and overlong-lived receipts', () => {
    const expired = signUploadReceipt(validInput(), secret);
    expect(verifyUploadReceipt(expired, secret, now + UPLOAD_RECEIPT_TTL_SECONDS)).toEqual({
      ok: false,
    });

    const overlong = signUploadReceipt(
      validInput({ exp: now + UPLOAD_RECEIPT_TTL_SECONDS + 1 }),
      secret,
    );
    expect(verifyUploadReceipt(overlong, secret, now + 1)).toEqual({ ok: false });
  });

  it('rejects a receipt used for another purpose', () => {
    const token = signUploadReceipt(validInput(), secret);
    const [payload, mac] = token.split('.');
    const claims = JSON.parse(Buffer.from(payload!, 'base64url').toString('utf8'));
    claims.purpose = 'avatar';
    const tampered = `${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${mac}`;

    expect(verifyUploadReceipt(tampered, secret, now + 10)).toEqual({ ok: false });
  });

  it.each(['', 'not-a-token', 'a.b.c', 'a.'])('rejects malformed token %j', (token) => {
    expect(verifyUploadReceipt(token, secret, now)).toEqual({ ok: false });
  });
});
