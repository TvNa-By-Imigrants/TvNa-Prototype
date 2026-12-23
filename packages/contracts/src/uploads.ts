import { z } from 'zod';

export const UPLOAD_PURPOSES = ['post', 'avatar'] as const;
export const uploadPurposeSchema = z.enum(UPLOAD_PURPOSES);
export type UploadPurpose = z.infer<typeof uploadPurposeSchema>;

export const UPLOAD_ALLOWED_FORMATS = 'jpg,jpeg,png,webp';

export const createUploadSignatureInputSchema = z
  .object({
    purpose: uploadPurposeSchema,
  })
  .strict();
export type CreateUploadSignatureInput = z.input<
  typeof createUploadSignatureInputSchema
>;

export const uploadSignatureParamsSchema = z.object({
  public_id: z.string().min(1),
  timestamp: z.string().min(1),
  allowed_formats: z.literal(UPLOAD_ALLOWED_FORMATS),
  overwrite: z.literal('false'),
  signature: z.string().min(1),
});
export type UploadSignatureParams = z.infer<typeof uploadSignatureParamsSchema>;

export const uploadSignatureResponseSchema = z.object({
  uploadUrl: z.string().url(),
  cloudName: z.string().min(1),
  apiKey: z.string().min(1),
  params: uploadSignatureParamsSchema,
  publicId: z.string().min(1),
  uploadReceipt: z.string().min(1),
});
export type UploadSignatureResponse = z.infer<
  typeof uploadSignatureResponseSchema
>;

export const verifyUploadInputSchema = z
  .object({
    uploadReceipt: z.string().trim().min(1),
  })
  .strict();
export type VerifyUploadInput = z.input<typeof verifyUploadInputSchema>;

export const verifyUploadResponseSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('verified'),
    secureUrl: z.string().url(),
  }),
  z.object({
    status: z.literal('not_ready'),
  }),
]);
export type VerifyUploadResponse = z.infer<typeof verifyUploadResponseSchema>;

export const CLOUDINARY_IMAGE_URL_PATTERN =
  /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/.+/i;

export function isCloudinaryImageUrl(value: string): boolean {
  return CLOUDINARY_IMAGE_URL_PATTERN.test(value.trim());
}
