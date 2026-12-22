import { createHash } from 'node:crypto';
import type { UploadPurpose } from '@repo/contracts';

export const CLOUDINARY_ROOT_FOLDER = 'tvna';
export const UPLOAD_FOLDER_PREFIX = `${CLOUDINARY_ROOT_FOLDER}/uploads`;

export function uploadFolderFor(
  purpose: UploadPurpose,
  userId: string,
): string {
  const owner = createHash('sha256')
    .update(userId, 'utf8')
    .digest('hex')
    .slice(0, 32);
  return `${UPLOAD_FOLDER_PREFIX}/${purpose}/${owner}`;
}

