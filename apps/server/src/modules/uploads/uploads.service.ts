import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Effect } from 'effect';
import {
  UPLOAD_ALLOWED_FORMATS,
  createUploadSignatureInputSchema,
  verifyUploadInputSchema,
  type UploadPurpose,
  type UploadSignatureParams,
  type UploadSignatureResponse,
  type VerifyUploadResponse,
} from '@repo/contracts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import {
  parse,
  type ValidationFailure,
} from '../../common/effect/index.ts';
import { domainError, type DomainError } from '../../domain/shared/errors.ts';
import { CloudinaryClient } from './cloudinary.client.ts';
import {
  signUploadReceipt,
  verifyUploadReceipt,
  UPLOAD_RECEIPT_TTL_SECONDS,
  type UploadReceiptClaims,
} from './upload-receipt.ts';
import { uploadFolderFor } from './upload-paths.ts';

export type UploadsError = DomainError | ValidationFailure;

export const SIGNATURE_RATE_LIMIT_MAX = 30;
export const SIGNATURE_RATE_LIMIT_WINDOW_MS = 60_000;
export const VERIFY_RATE_LIMIT_MAX = 60;
export const VERIFY_RATE_LIMIT_WINDOW_MS = 60_000;
const ALLOWED_IMAGE_FORMATS = new Set(['jpg', 'jpeg', 'png', 'webp']);

interface VerifiedAsset {
  readonly secureUrl: string;
  readonly publicId: string;
}

@Injectable()
export class UploadsService {
  private readonly signatureWindows = new Map<
    string,
    { start: number; count: number }
  >();
  private readonly verifyWindows = new Map<
    string,
    { start: number; count: number }
  >();

  constructor(
    @Inject(CloudinaryClient)
    private readonly cloudinary: CloudinaryClient,
  ) {}

  createSignature(
    userId: string,
    rawInput: unknown,
  ): Effect.Effect<UploadSignatureResponse, UploadsError> {
    const self = this;
    return Effect.gen(function* () {
      const input = yield* parse(createUploadSignatureInputSchema, rawInput);
      const config = yield* self.requireConfig();
      const nowMs = Date.now();
      const rateLimitError = self.checkRateLimit(
        self.signatureWindows,
        userId,
        nowMs,
        SIGNATURE_RATE_LIMIT_MAX,
        SIGNATURE_RATE_LIMIT_WINDOW_MS,
        'Too many upload requests',
      );
      if (rateLimitError) return yield* Effect.fail(rateLimitError);

      const nowSeconds = Math.floor(nowMs / 1000);
      const folder = uploadFolderFor(input.purpose, userId);
      const publicId = `${folder}/${randomUUID()}`;
      const unsignedParams = {
        public_id: publicId,
        timestamp: String(nowSeconds),
        allowed_formats: UPLOAD_ALLOWED_FORMATS,
        overwrite: 'false',
      } satisfies Omit<UploadSignatureParams, 'signature'>;
      const signature = self.cloudinary.signUploadParams(unsignedParams);
      const uploadParams: UploadSignatureParams = {
        ...unsignedParams,
        signature,
      };
      const uploadReceipt = signUploadReceipt(
        {
          userId,
          purpose: input.purpose,
          folder,
          publicId,
          uploadParams,
          iat: nowSeconds,
          exp: nowSeconds + UPLOAD_RECEIPT_TTL_SECONDS,
        },
        config.receiptSecret,
      );

      return {
        uploadUrl: `${config.uploadUrlBase}/image/upload`,
        cloudName: config.settings.cloudName,
        apiKey: config.settings.apiKey,
        params: uploadParams,
        publicId,
        uploadReceipt,
      };
    });
  }

  verifyUpload(
    userId: string,
    rawInput: unknown,
  ): Effect.Effect<VerifyUploadResponse, UploadsError> {
    const self = this;
    return Effect.gen(function* () {
      const input = yield* parse(verifyUploadInputSchema, rawInput);
      const config = yield* self.requireConfig();
      const rateLimitError = self.checkVerifyRateLimit(userId, Date.now());
      if (rateLimitError) return yield* Effect.fail(rateLimitError);
      const claims = yield* self.decodeReceipt(
        input.uploadReceipt,
        userId,
        undefined,
        config.receiptSecret,
      );
      const asset = yield* self.verifyClaimsAsset(claims, config);
      if (!asset) return { status: 'not_ready' as const };
      return { status: 'verified' as const, secureUrl: asset.secureUrl };
    });
  }

  verifyForWrite(
    userId: string,
    input: {
      readonly purpose: UploadPurpose;
      readonly secureUrl: string;
      readonly uploadReceipt: string;
    },
  ): Effect.Effect<VerifiedAsset, DomainError> {
    const self = this;
    return Effect.gen(function* () {
      const config = yield* self.requireConfig();
      const rateLimitError = self.checkVerifyRateLimit(userId, Date.now());
      if (rateLimitError) return yield* Effect.fail(rateLimitError);
      const claims = yield* self.decodeReceipt(
        input.uploadReceipt,
        userId,
        input.purpose,
        config.receiptSecret,
      );
      const asset = yield* self.verifyClaimsAsset(claims, config);
      if (!asset) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPLOAD_INVALID_ASSET,
            'Uploaded image could not be verified',
            400,
          ),
        );
      }
      if (asset.secureUrl !== input.secureUrl) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPLOAD_RECEIPT_INVALID,
            'Upload receipt does not match the image URL',
            400,
          ),
        );
      }
      return asset;
    });
  }

  private requireConfig(): Effect.Effect<
    {
      settings: NonNullable<CloudinaryClient['settings']>;
      receiptSecret: string;
      uploadUrlBase: string;
    },
    DomainError
  > {
    const settings = this.cloudinary.settings;
    const receiptSecret = process.env.BETTER_AUTH_SECRET;
    if (!settings || !receiptSecret || receiptSecret.trim().length === 0) {
      return Effect.fail(
        domainError(
          ERROR_CODES.UPLOAD_NOT_CONFIGURED,
          'Photo uploads are not configured',
          503,
        ),
      );
    }
    return Effect.succeed({
      settings,
      receiptSecret,
      uploadUrlBase: `https://api.cloudinary.com/v1_1/${encodeURIComponent(settings.cloudName)}`,
    });
  }

  private checkVerifyRateLimit(
    userId: string,
    nowMs: number,
  ): DomainError | null {
    return this.checkRateLimit(
      this.verifyWindows,
      userId,
      nowMs,
      VERIFY_RATE_LIMIT_MAX,
      VERIFY_RATE_LIMIT_WINDOW_MS,
      'Too many upload verification requests',
    );
  }

  private checkRateLimit(
    windows: Map<string, { start: number; count: number }>,
    userId: string,
    nowMs: number,
    max: number,
    windowMs: number,
    message: string,
  ): DomainError | null {
    const existing = windows.get(userId);
    if (!existing || nowMs - existing.start >= windowMs) {
      if (windows.size >= 10_000) {
        for (const [key, window] of windows) {
          if (nowMs - window.start >= windowMs) {
            windows.delete(key);
          }
        }
      }
      windows.set(userId, { start: nowMs, count: 1 });
      return null;
    }
    if (existing.count >= max) {
      return domainError(ERROR_CODES.RATE_LIMITED, message, 429);
    }
    existing.count += 1;
    return null;
  }

  private decodeReceipt(
    token: string,
    userId: string,
    expectedPurpose: UploadPurpose | undefined,
    secret: string,
  ): Effect.Effect<UploadReceiptClaims, DomainError> {
    const verified = verifyUploadReceipt(
      token,
      secret,
      Math.floor(Date.now() / 1000),
    );
    if (!verified.ok) {
      return Effect.fail(
        domainError(
          ERROR_CODES.UPLOAD_RECEIPT_INVALID,
          'Upload receipt is invalid or expired',
          400,
        ),
      );
    }
    const claims = verified.claims;
    if (claims.userId !== userId) {
      return Effect.fail(
        domainError(
          ERROR_CODES.UPLOAD_RECEIPT_INVALID,
          'Upload receipt is invalid or expired',
          400,
        ),
      );
    }
    if (expectedPurpose && claims.purpose !== expectedPurpose) {
      return Effect.fail(
        domainError(
          ERROR_CODES.UPLOAD_RECEIPT_INVALID,
          'Upload receipt is invalid or expired',
          400,
        ),
      );
    }
    const consistent =
      claims.folder === uploadFolderFor(claims.purpose, claims.userId) &&
      claims.publicId.startsWith(`${claims.folder}/`) &&
      claims.publicId.length > claims.folder.length + 1 &&
      claims.uploadParams.public_id === claims.publicId;
    if (!consistent) {
      return Effect.fail(
        domainError(
          ERROR_CODES.UPLOAD_RECEIPT_INVALID,
          'Upload receipt is invalid or expired',
          400,
        ),
      );
    }
    return Effect.succeed(claims);
  }

  private verifyClaimsAsset(
    claims: UploadReceiptClaims,
    config: {
      settings: NonNullable<CloudinaryClient['settings']>;
      receiptSecret: string;
    },
  ): Effect.Effect<VerifiedAsset | null, DomainError> {
    const self = this;
    return Effect.gen(function* () {
      const resource = yield* Effect.tryPromise({
        try: () => self.cloudinary.fetchImageResource(claims.publicId),
        catch: () =>
          domainError(
            ERROR_CODES.UPSTREAM_UNAVAILABLE,
            'Image provider is unavailable',
            502,
          ),
      });
      if (!resource) return null;

      if (
        resource.resource_type !== 'image' ||
        (resource.type !== undefined && resource.type !== 'upload')
      ) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPLOAD_INVALID_FORMAT,
            'Only PNG, JPEG, or WebP images are supported',
            400,
          ),
        );
      }

      const format =
        typeof resource.format === 'string'
          ? resource.format.toLowerCase()
          : '';
      if (!ALLOWED_IMAGE_FORMATS.has(format)) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPLOAD_INVALID_FORMAT,
            'Only PNG, JPEG, or WebP images are supported',
            400,
          ),
        );
      }

      if (resource.public_id !== claims.publicId) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPLOAD_INVALID_ASSET,
            'Uploaded image could not be verified',
            400,
          ),
        );
      }

      if (
        (typeof resource.folder === 'string' &&
          resource.folder.length > 0 &&
          resource.folder !== claims.folder) ||
        (typeof resource.asset_folder === 'string' &&
          resource.asset_folder.length > 0 &&
          resource.asset_folder !== claims.folder)
      ) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPLOAD_INVALID_ASSET,
            'Uploaded image could not be verified',
            400,
          ),
        );
      }

      const version = resource.version;
      if (
        typeof version !== 'number' ||
        !Number.isFinite(version) ||
        version <= 0 ||
        typeof resource.secure_url !== 'string' ||
        resource.secure_url.length === 0
      ) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPSTREAM_INVALID_RESPONSE,
            'Image provider returned an invalid response',
            502,
          ),
        );
      }

      const expectedSecureUrl = `https://res.cloudinary.com/${config.settings.cloudName}/image/upload/v${version}/${claims.publicId}.${format}`;
      if (resource.secure_url !== expectedSecureUrl) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.UPLOAD_INVALID_ASSET,
            'Uploaded image could not be verified',
            400,
          ),
        );
      }

      return { secureUrl: expectedSecureUrl, publicId: claims.publicId };
    });
  }
}
