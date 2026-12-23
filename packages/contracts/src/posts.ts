import { z } from 'zod';
import { isCloudinaryImageUrl } from './uploads.ts';

export const postAuthorSchema = z.object({
  id: z.string(),
  name: z.string(),
  handle: z.string().nullable().optional(),
  avatar: z.string().nullable().optional(),
  verified: z.boolean().default(false),
});
export type PostAuthor = z.infer<typeof postAuthorSchema>;

export const postStatsSchema = z.object({
  likes: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  views: z.number().int().min(0).default(0),
  shares: z.number().int().min(0).default(0),
});
export type PostStats = z.infer<typeof postStatsSchema>;

export const postSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string(),
  description: z.string(),
  image: z.string(),
  photos: z.array(z.string()).default([]),
  location: z.string().nullable().optional(),
  locationUrl: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
  stats: postStatsSchema,
  author: postAuthorSchema,
  liked: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Post = z.infer<typeof postSchema>;

export const postResponseSchema = z.object({
  post: postSchema,
});
export type PostResponse = z.infer<typeof postResponseSchema>;

export const postLikeResponseSchema = z.object({
  id: z.string(),
  liked: z.boolean(),
  likesCount: z.number().int().min(0),
});
export type PostLikeResponse = z.infer<typeof postLikeResponseSchema>;

export const postShareResponseSchema = z.object({
  id: z.string(),
  shareUrl: z.string(),
  sharesCount: z.number().int().min(0),
});
export type PostShareResponse = z.infer<typeof postShareResponseSchema>;

export const postsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PostsQuery = z.infer<typeof postsQuerySchema>;
export type PostsQueryInput = z.input<typeof postsQuerySchema>;

function isValidHttpUrl(urlString: string): boolean {
  const trimmed = urlString.trim();
  if (!trimmed) return true;
  try {
    const URLConstructor = (globalThis as unknown as { URL?: typeof globalThis.URL }).URL;
    if (typeof URLConstructor === 'function') {
      const parsed = new URLConstructor(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
  } catch {
    return false;
  }
  return /^https?:\/\/.+/i.test(trimmed);
}

export const MAX_POST_PHOTOS = 10;

export const createPostInputSchema = z
  .object({
    title: z.string().trim().max(100).optional().default(''),
    description: z.string().trim().max(500).optional(),
    body: z.string().trim().max(500).optional(),
    image: z.string().trim().optional().default(''),
    photos: z
      .array(z.string().trim())
      .max(MAX_POST_PHOTOS)
      .optional()
      .default([]),
    photoUploadReceipts: z
      .array(z.string().trim().min(1))
      .max(MAX_POST_PHOTOS)
      .optional()
      .default([]),
    location: z.string().trim().nullable().optional(),
    locationUrl: z.string().trim().nullable().optional(),
    tags: z.array(z.string().trim()).max(20).optional().default([]),
  })
  .superRefine((data, ctx) => {
    const text = (data.description ?? data.body ?? '').trim();
    const hasPhotos = Array.isArray(data.photos) && data.photos.length > 0;
    if (text.length === 0 && !hasPhotos) {
      ctx.addIssue({
        code: 'custom',
        message: 'Post must have content or at least one photo',
        path: ['description'],
      });
    }

    data.photos.forEach((photo, index) => {
      if (!isCloudinaryImageUrl(photo)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Photos must be uploaded Cloudinary image URLs',
          path: ['photos', index],
        });
      }
    });

    if (data.photos.length === 0 && data.image.length > 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Image requires at least one photo',
        path: ['image'],
      });
    }

    if (data.photos.length > 0 && data.image !== data.photos[0]) {
      ctx.addIssue({
        code: 'custom',
        message: 'Image must match the first photo',
        path: ['image'],
      });
    }

    if (data.photoUploadReceipts.length !== data.photos.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'One upload receipt is required for each photo',
        path: ['photoUploadReceipts'],
      });
    }

    if (data.locationUrl && data.locationUrl.trim().length > 0) {
      if (!isValidHttpUrl(data.locationUrl)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Location URL must be a valid HTTP or HTTPS URL',
          path: ['locationUrl'],
        });
      }

      if (!data.location || data.location.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          message: 'Location name is required when location URL is provided',
          path: ['location'],
        });
      }
    }
  });
export type CreatePostInput = z.input<typeof createPostInputSchema>;
export type CreatePostOutput = z.output<typeof createPostInputSchema>;

export const paginatedPostsSchema = z.object({
  items: z.array(postSchema),
  posts: z.array(postSchema),
  total: z.number().int().min(0),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  totalPages: z.number().int().min(0),
});
export type PaginatedPosts = z.infer<typeof paginatedPostsSchema>;
