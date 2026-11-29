import { z } from 'zod';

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
