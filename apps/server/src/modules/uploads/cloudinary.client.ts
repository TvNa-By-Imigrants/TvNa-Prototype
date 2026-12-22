import { Injectable } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import {
  loadCloudinaryConfig,
  type CloudinarySettings,
} from './cloudinary-config.ts';

export interface CloudinaryResource {
  readonly public_id?: unknown;
  readonly format?: unknown;
  readonly resource_type?: unknown;
  readonly secure_url?: unknown;
  readonly version?: unknown;
  readonly type?: unknown;
  readonly folder?: unknown;
  readonly asset_folder?: unknown;
}

export class CloudinaryProviderError extends Error {
  constructor(readonly httpCode: number | undefined) {
    super('Cloudinary request failed');
    this.name = 'CloudinaryProviderError';
  }
}

function providerHttpStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const candidate = error as {
    http_code?: unknown;
    statusCode?: unknown;
    error?: { http_code?: unknown };
    response?: { status?: unknown };
  };
  const values = [
    candidate.http_code,
    candidate.statusCode,
    candidate.error?.http_code,
    candidate.response?.status,
  ];
  return values.find(
    (value): value is number =>
      typeof value === 'number' && Number.isInteger(value),
  );
}

@Injectable()
export class CloudinaryClient {
  readonly settings: CloudinarySettings | null;

  constructor() {
    const result = loadCloudinaryConfig();
    if (
      (process.env.NODE_ENV ?? '').trim() === 'production' &&
      !result.configured
    ) {
      throw new Error('Cloudinary configuration is missing or invalid');
    }
    this.settings = result.configured ? result.settings : null;
  }

  signUploadParams(params: Record<string, string>): string {
    if (!this.settings) {
      throw new Error('Cloudinary configuration is missing');
    }
    return cloudinary.utils.api_sign_request(
      params,
      this.settings.apiSecret,
    );
  }

  async fetchImageResource(
    publicId: string,
  ): Promise<CloudinaryResource | null> {
    if (!this.settings) {
      throw new Error('Cloudinary configuration is missing');
    }
    try {
      const resource = await cloudinary.api.resource(publicId, {
        resource_type: 'image',
        type: 'upload',
        cloud_name: this.settings.cloudName,
        api_key: this.settings.apiKey,
        api_secret: this.settings.apiSecret,
      });
      return resource as unknown as CloudinaryResource;
    } catch (error) {
      if (providerHttpStatus(error) === 404) return null;
      throw new CloudinaryProviderError(providerHttpStatus(error));
    }
  }
}
