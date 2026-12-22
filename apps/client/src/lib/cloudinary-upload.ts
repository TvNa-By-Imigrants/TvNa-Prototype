import {
  uploadSignatureResponseSchema,
  verifyUploadResponseSchema,
  type UploadPurpose,
} from '@repo/contracts';

import { apiRequest, ApiRequestError, isAbortError } from './api';

const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export type UploadedImage = {
  secureUrl: string;
  uploadReceipt: string;
};

export type UploadImageOptions = {
  signal?: AbortSignal;
  /** Check a receipt from an earlier ambiguous attempt before asking for a new one. */
  existingReceipt?: string;
};

export class ImageUploadError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly uploadReceipt?: string,
  ) {
    super(message);
    this.name = 'ImageUploadError';
  }
}

async function verifyReady(
  uploadReceipt: string,
  signal?: AbortSignal,
): Promise<UploadedImage | null> {
  const response = await apiRequest<unknown>('/api/v1/uploads/verify', {
    method: 'POST',
    body: { uploadReceipt },
    redirectOnUnauthorized: false,
    signal,
  });
  const parsed = verifyUploadResponseSchema.parse(response);
  if (parsed.status !== 'verified') return null;
  return { secureUrl: parsed.secureUrl, uploadReceipt };
}

const STALE_RECEIPT_CODES = new Set([
  'UPLOAD_RECEIPT_INVALID',
  'UPLOAD_INVALID_ASSET',
  'UPLOAD_INVALID_FORMAT',
]);

export async function uploadImage(
  file: File,
  purpose: UploadPurpose,
  options: UploadImageOptions = {},
): Promise<UploadedImage> {
  if (!ACCEPTED_TYPES.has(file.type)) {
    throw new ImageUploadError(
      'Only PNG, JPEG, or WebP images are supported',
      'UPLOAD_INVALID_FORMAT',
    );
  }

  const { signal } = options;
  if (options.existingReceipt) {
    try {
      const verified = await verifyReady(options.existingReceipt, signal);
      if (verified) return verified;
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (
        !(error instanceof ApiRequestError) ||
        !error.code ||
        !STALE_RECEIPT_CODES.has(error.code)
      ) {
        throw error;
      }
    }
  }

  const signatureRaw = await apiRequest<unknown>('/api/v1/uploads/signature', {
    method: 'POST',
    body: { purpose },
    redirectOnUnauthorized: false,
    signal,
  });
  const signature = uploadSignatureResponseSchema.parse(signatureRaw);

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signature.apiKey);
  form.append('public_id', signature.params.public_id);
  form.append('timestamp', signature.params.timestamp);
  form.append('allowed_formats', signature.params.allowed_formats);
  form.append('overwrite', signature.params.overwrite);
  form.append('signature', signature.params.signature);

  let response: Response;
  try {
    response = await fetch(signature.uploadUrl, {
      method: 'POST',
      body: form,
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ImageUploadError(
      'Upload failed',
      undefined,
      signature.uploadReceipt,
    );
  }
  if (!response.ok) {
    throw new ImageUploadError(
      'Upload failed',
      undefined,
      signature.uploadReceipt,
    );
  }

  const verified = await verifyReady(signature.uploadReceipt, signal);
  if (!verified) {
    throw new ImageUploadError(
      'Upload is not ready to verify',
      undefined,
      signature.uploadReceipt,
    );
  }
  return verified;
}
