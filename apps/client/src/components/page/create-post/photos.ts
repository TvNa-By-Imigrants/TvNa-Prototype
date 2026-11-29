/** Accepted image types. Mirrors the `accept` attribute on the file input. */
export const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const

export const PHOTO_LIMIT = 4

/** Maximum photo file size: 5MB. */
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024

export type Photo = {
  id: string
  src: string
  file?: File
  /** Object URLs we created, so they can be revoked. Plain paths are not. */
  objectUrl?: boolean
}

export type AddPhotosError = "unsupported" | "too-many" | "too-large" | null

export type AddPhotosResult = {
  photos: Photo[]
  error: AddPhotosError
}

let photoCounter = 0

function nextId(): string {
  photoCounter += 1
  return `photo-${photoCounter}`
}

export function isAcceptedPhoto(file: File): boolean {
  return (PHOTO_TYPES as readonly string[]).includes(file.type)
}

/**
 * Adds picked files to the current list. Reads `current` rather than taking a
 * count so two fast drops cannot both pass the cap check.
 * `createUrl` is injectable so jsdom can call this without `URL.createObjectURL`.
 */
export function addPhotos(
  current: Photo[],
  files: readonly File[],
  createUrl: (file: File) => string = (file) => URL.createObjectURL(file),
): AddPhotosResult {
  if (files.length === 0) return { photos: current, error: null }

  if (files.some((file) => !isAcceptedPhoto(file))) {
    return { photos: current, error: "unsupported" }
  }

  if (files.some((file) => file.size > MAX_PHOTO_SIZE_BYTES)) {
    return { photos: current, error: "too-large" }
  }

  if (current.length >= PHOTO_LIMIT) {
    return { photos: current, error: "too-many" }
  }

  if (current.length + files.length > PHOTO_LIMIT) {
    return { photos: current, error: "too-many" }
  }

  const added = files.map((file) => ({
    id: nextId(),
    src: createUrl(file),
    file,
    objectUrl: true,
  }))

  return { photos: [...current, ...added], error: null }
}

/** Revokes only the object URLs this module created; seeded paths are left alone. */
export function releasePhotos(photos: readonly Photo[]): void {
  for (const photo of photos) {
    if (photo.objectUrl) URL.revokeObjectURL(photo.src)
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"))
    reader.readAsDataURL(file)
  })
}

/**
 * Converts picked photos to data URLs for submission. Photos without a backing
 * file (e.g. seeded paths in tests) are passed through unchanged.
 */
export async function uploadPhotos(photos: readonly Photo[]): Promise<string[]> {
  const urls: string[] = []
  for (const photo of photos) {
    urls.push(photo.file ? await fileToDataUrl(photo.file) : photo.src)
  }
  return urls
}
