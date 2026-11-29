import {
  paginatedPostsSchema,
  postLikeResponseSchema,
  postResponseSchema,
  postSchema,
  postShareResponseSchema,
  type CreatePostInput,
  type PaginatedPosts,
  type Post,
  type PostLikeResponse,
  type PostShareResponse,
  type PostsQuery,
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

export async function fetchPosts(
  query?: PostsQuery,
): Promise<PaginatedPosts> {
  const params = new URLSearchParams();
  if (query?.page) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit));
  const queryString = params.toString();
  const url = `/api/v1/posts${queryString ? `?${queryString}` : ''}`;

  const response = await apiRequest<unknown>(url, {
    redirectOnUnauthorized: false,
  });
  const parsed = paginatedPostsSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected posts payload');
  }
  return parsed.data;
}

export async function fetchFollowingPosts(
  query?: PostsQuery,
): Promise<PaginatedPosts> {
  const params = new URLSearchParams();
  if (query?.page) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit));
  const queryString = params.toString();
  const url = `/api/v1/posts/following${queryString ? `?${queryString}` : ''}`;

  const response = await apiRequest<unknown>(url, {
    redirectOnUnauthorized: false,
  });
  const parsed = paginatedPostsSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected posts payload');
  }
  return parsed.data;
}

export async function createPost(
  input: CreatePostInput,
): Promise<Post> {
  const response = await apiRequest<{ post: unknown }>('/api/v1/posts', {
    method: 'POST',
    body: input,
  });
  return parsePostResponse(response?.post);
}

export async function fetchPostById(id: string): Promise<Post> {
  const response = await apiRequest<unknown>(
    `/api/v1/posts/${encodeURIComponent(id)}`,
    { redirectOnUnauthorized: false },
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
    { method: 'POST', redirectOnUnauthorized: false },
  );
  const parsed = postShareResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected post share payload');
  }
  return parsed.data;
}
