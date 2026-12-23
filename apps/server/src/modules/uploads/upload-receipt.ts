import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import {
  UPLOAD_ALLOWED_FORMATS,
  UPLOAD_PURPOSES,
  type UploadPurpose,
  type UploadSignatureParams,
} from '@repo/contracts';

export const UPLOAD_RECEIPT_VERSION = 1;
export const UPLOAD_RECEIPT_TTL_SECONDS = 24 * 60 * 60;
const RECEIPT_KEY_CONTEXT = 'tvna-cloudinary-upload-receipt-v1';

const uploadReceiptClaimsSchema = z.object({
  v: z.literal(UPLOAD_RECEIPT_VERSION),
  userId: z.string().min(1),
  purpose: z.enum(UPLOAD_PURPOSES),
  folder: z.string().min(1),
  publicId: z.string().min(1),
  uploadParams: z.object({
    public_id: z.string().min(1),
    timestamp: z.string().min(1),
    allowed_formats: z.literal(UPLOAD_ALLOWED_FORMATS),
    overwrite: z.literal('false'),
    signature: z.string().min(1),
  }),
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
});

export type UploadReceiptClaims = z.infer<typeof uploadReceiptClaimsSchema>;

export interface SignUploadReceiptInput {
  readonly userId: string;
  readonly purpose: UploadPurpose;
  readonly folder: string;
  readonly publicId: string;
  readonly uploadParams: UploadSignatureParams;
  readonly iat: number;
  readonly exp?: number;
}

export type UploadReceiptVerification =
  | { readonly ok: true; readonly claims: UploadReceiptClaims }
  | { readonly ok: false };

function deriveReceiptKey(secret: string, purpose: UploadPurpose): Buffer {
  return createHmac('sha256', secret)
    .update(`${RECEIPT_KEY_CONTEXT}:${purpose}`, 'utf8')
    .digest();
}

function computeMac(
  payload: string,
  secret: string,
  purpose: UploadPurpose,
): string {
  return createHmac('sha256', deriveReceiptKey(secret, purpose))
    .update(payload, 'utf8')
    .digest('base64url');
}

export function signUploadReceipt(
  input: SignUploadReceiptInput,
  secret: string,
): string {
  const claims: UploadReceiptClaims = {
    v: UPLOAD_RECEIPT_VERSION,
    userId: input.userId,
    purpose: input.purpose,
    folder: input.folder,
    publicId: input.publicId,
    uploadParams: input.uploadParams,
    iat: input.iat,
    exp: input.exp ?? input.iat + UPLOAD_RECEIPT_TTL_SECONDS,
  };
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString(
    'base64url',
  );
  return `${payload}.${computeMac(payload, secret, claims.purpose)}`;
}

export function verifyUploadReceipt(
  token: string,
  secret: string,
  nowSeconds: number,
): UploadReceiptVerification {
  if (typeof token !== 'string' || token.length === 0 || token.length > 4096) {
    return { ok: false };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false };
  const [payload, providedMac] = parts;
  if (!payload || !providedMac) return { ok: false };

  let rawClaims: unknown;
  try {
    rawClaims = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    );
  } catch {
    return { ok: false };
  }
  const parsed = uploadReceiptClaimsSchema.safeParse(rawClaims);
  if (!parsed.success) return { ok: false };

  const claims = parsed.data;
  const expectedMac = computeMac(payload, secret, claims.purpose);
  const expectedBuffer = Buffer.from(expectedMac, 'utf8');
  const providedBuffer = Buffer.from(providedMac, 'utf8');
  if (
    expectedBuffer.length !== providedBuffer.length ||
    !timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return { ok: false };
  }

  if (
    claims.exp <= nowSeconds ||
    claims.exp <= claims.iat ||
    claims.exp - claims.iat > UPLOAD_RECEIPT_TTL_SECONDS
  ) {
    return { ok: false };
  }

  return { ok: true, claims };
}
