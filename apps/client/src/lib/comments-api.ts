import {
  commentsListSchema,
  commentSchema,
  type Comment,
} from '@repo/contracts';
import { apiRequest } from './api';

export async function fetchComments(postId: string): Promise<Comment[]> {
  const response = await apiRequest<unknown>(
    `/api/v1/posts/${encodeURIComponent(postId)}/comments`,
    { redirectOnUnauthorized: false },
  );
  const parsed = commentsListSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected comments payload');
  }
  return parsed.data.items;
}

export async function createComment(
  postId: string,
  text: string,
): Promise<Comment> {
  const response = await apiRequest<{ comment: unknown }>(
    `/api/v1/posts/${encodeURIComponent(postId)}/comments`,
    { method: 'POST', body: { text } },
  );
  const parsed = commentSchema.safeParse(response?.comment);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected comment payload');
  }
  return parsed.data;
}

export async function deleteComment(commentId: string): Promise<void> {
  await apiRequest<void>(`/api/v1/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
  });
}
