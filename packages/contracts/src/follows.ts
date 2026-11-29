import { z } from 'zod';

export const followStatusSchema = z.object({
  following: z.boolean(),
});
export type FollowStatus = z.infer<typeof followStatusSchema>;

export const followToggleResponseSchema = z.object({
  following: z.boolean(),
  followersCount: z.number().int().min(0),
  followingCount: z.number().int().min(0),
});
export type FollowToggleResponse = z.infer<typeof followToggleResponseSchema>;
