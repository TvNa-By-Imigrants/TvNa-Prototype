export interface CloudinarySettings {
  readonly cloudName: string;
  readonly apiKey: string;
  readonly apiSecret: string;
}

export type CloudinaryConfigResult =
  | { readonly configured: true; readonly settings: CloudinarySettings }
  | { readonly configured: false; readonly reason: 'missing' | 'invalid' };

function isSafeSetting(value: string): boolean {
  return value.length > 0 && !/[\s/\\?#]/.test(value);
}

export function parseCloudinaryUrl(raw: string): CloudinarySettings | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'cloudinary:') return null;
    const cloudName = decodeURIComponent(parsed.hostname);
    const apiKey = decodeURIComponent(parsed.username);
    const apiSecret = decodeURIComponent(parsed.password);
    if (
      !isSafeSetting(cloudName) ||
      !isSafeSetting(apiKey) ||
      apiSecret.length === 0
    ) {
      return null;
    }
    return { cloudName, apiKey, apiSecret };
  } catch {
    return null;
  }
}

/**
 * Individual variables take precedence over CLOUDINARY_URL. Supplying both
 * forms is accepted only when they resolve to the same credentials.
 */
export function loadCloudinaryConfig(
  env: NodeJS.ProcessEnv = process.env,
): CloudinaryConfigResult {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim() ?? '';
  const apiKey = env.CLOUDINARY_API_KEY?.trim() ?? '';
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim() ?? '';
  const rawUrl = env.CLOUDINARY_URL?.trim() ?? '';

  const individualCount = [cloudName, apiKey, apiSecret].filter(Boolean).length;
  if (individualCount > 0 && individualCount < 3) {
    return { configured: false, reason: 'invalid' };
  }

  const fromUrl = rawUrl ? parseCloudinaryUrl(rawUrl) : null;
  if (rawUrl && !fromUrl) {
    return { configured: false, reason: 'invalid' };
  }

  if (individualCount === 3) {
    const settings: CloudinarySettings = { cloudName, apiKey, apiSecret };
    if (
      fromUrl &&
      (fromUrl.cloudName !== settings.cloudName ||
        fromUrl.apiKey !== settings.apiKey ||
        fromUrl.apiSecret !== settings.apiSecret)
    ) {
      return { configured: false, reason: 'invalid' };
    }
    return { configured: true, settings };
  }

  if (fromUrl) {
    return { configured: true, settings: fromUrl };
  }

  return { configured: false, reason: 'missing' };
}
