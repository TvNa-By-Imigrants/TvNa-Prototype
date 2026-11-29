import { z } from 'zod';

export const commentAuthorSchema = z.object({
  id: z.string(),
  name: z.string(),
  avatar: z.string().nullable().optional(),
});
export type CommentAuthor = z.infer<typeof commentAuthorSchema>;

export const commentSchema = z.object({
  id: z.string(),
  postId: z.string(),
  text: z.string(),
  author: commentAuthorSchema,
  createdAt: z.string(),
});
export type Comment = z.infer<typeof commentSchema>;

export const createCommentInputSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});
export type CreateCommentInput = z.input<typeof createCommentInputSchema>;
export type CreateCommentOutput = z.output<typeof createCommentInputSchema>;

export const commentsListSchema = z.object({
  items: z.array(commentSchema),
  total: z.number().int().min(0),
});
export type CommentsList = z.infer<typeof commentsListSchema>;

export const commentResponseSchema = z.object({
  comment: commentSchema,
});
export type CommentResponse = z.infer<typeof commentResponseSchema>;
