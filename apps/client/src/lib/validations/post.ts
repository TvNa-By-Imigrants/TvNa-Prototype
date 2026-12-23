import { z } from "zod"

export const BODY_MAX_LENGTH = 500
export const TITLE_MAX_LENGTH = 100
export const PHOTO_LIMIT = 10

export type CreatePostMessages = {
  bodyTooLong: string
  emptyPost: string
  invalidUrl: string
  locationNameRequired: string
  titleTooLong: string
  tooManyPhotos: string
}

/** Validates that a string is a valid HTTP(S) URL or empty. */
export function isValidHttpUrl(urlString: string): boolean {
  const trimmed = urlString.trim()
  if (!trimmed) return true
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

export const photoSchema = z.object({
  id: z.string(),
  src: z.string(),
  file: z.instanceof(File).optional(),
  objectUrl: z.boolean().optional(),
})

export function createPostFormSchema(messages: CreatePostMessages) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .max(TITLE_MAX_LENGTH, messages.titleTooLong)
        .optional()
        .or(z.literal("")),
      body: z
        .string()
        .max(BODY_MAX_LENGTH, messages.bodyTooLong),
      photos: z
        .array(photoSchema)
        .max(PHOTO_LIMIT, messages.tooManyPhotos)
        .default([]),
      location: z
        .string()
        .trim()
        .nullable()
        .optional()
        .or(z.literal("")),
      locationUrl: z
        .string()
        .trim()
        .nullable()
        .optional()
        .or(z.literal("")),
    })
    .refine(
      (data) => data.body.trim().length > 0 || (data.photos && data.photos.length > 0),
      {
        message: messages.emptyPost,
        path: ["body"],
      },
    )
    .refine(
      (data) => !data.locationUrl || isValidHttpUrl(data.locationUrl),
      {
        message: messages.invalidUrl,
        path: ["locationUrl"],
      },
    )
    .refine(
      (data) =>
        !data.locationUrl ||
        (data.location != null && data.location.trim().length > 0),
      {
        message: messages.locationNameRequired,
        path: ["location"],
      },
    )
}

export type CreatePostFormValues = z.infer<ReturnType<typeof createPostFormSchema>>
