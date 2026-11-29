import {
  postLikeResponseSchema,
  postResponseSchema,
  postSchema,
  postShareResponseSchema,
  type Post,
  type PostLikeResponse,
  type PostShareResponse,
} from '@repo/contracts';
import { apiRequest } from './api';

function parsePostResponse(response: unknown): Post {
  const enveloped = postResponseSchema.safeParse(response);
  if (enveloped.success) {
    return enveloped.data.post;
  }
  const direct = postSchema.safeParse(response);
  if (direct.success) {
    return direct.data;
  }
  throw new Error('The server returned an unexpected post payload');
}

export async function fetchPostById(id: string): Promise<Post> {
  const response = await apiRequest<unknown>(
    `/api/v1/posts/${encodeURIComponent(id)}`,
  );
  return parsePostResponse(response);
}

export async function togglePostLike(id: string): Promise<PostLikeResponse> {
  const response = await apiRequest<unknown>(
    `/api/v1/posts/${encodeURIComponent(id)}/like`,
    { method: 'POST' },
  );
  const parsed = postLikeResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected post like payload');
  }
  return parsed.data;
}

export async function recordPostShare(id: string): Promise<PostShareResponse> {
  const response = await apiRequest<unknown>(
    `/api/v1/posts/${encodeURIComponent(id)}/share`,
    { method: 'POST' },
  );
  const parsed = postShareResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected post share payload');
  }
  return parsed.data;
}
