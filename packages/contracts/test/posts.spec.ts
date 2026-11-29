import { describe, expect, it } from 'vitest';
import {
  ERROR_CODES,
  createPostInputSchema,
  paginatedPostsSchema,
  postLikeResponseSchema,
  postResponseSchema,
  postSchema,
  postShareResponseSchema,
  postsQuerySchema,
} from '../src/index.ts';

const validPost = {
  id: 'post-1',
  userId: 'user-1',
  title: 'Weekend in Phnom Penh',
  description: 'Had a wonderful time exploring Riverside and enjoying matcha.',
  image: 'https://example.com/cover.webp',
  photos: ['https://example.com/cover.webp'],
  location: 'Sisowath Quay',
  locationUrl: 'https://maps.google.com/?q=Sisowath+Quay',
  tags: ['#Riverside', '#PhnomPenh'],
  stats: {
    likes: 10,
    comments: 2,
    views: 150,
    shares: 4,
  },
  author: {
    id: 'user-1',
    name: 'Dara',
    handle: '@dara',
    avatar: 'https://example.com/dara.webp',
    verified: true,
  },
  liked: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('posts contract', () => {
  it('includes POST_NOT_FOUND error code', () => {
    expect(ERROR_CODES.POST_NOT_FOUND).toBe('POST_NOT_FOUND');
  });

  it('validates a complete post model', () => {
    const result = postSchema.safeParse(validPost);
    expect(result.success).toBe(true);
  });

  it('validates post envelope response', () => {
    const result = postResponseSchema.safeParse({ post: validPost });
    expect(result.success).toBe(true);
  });

  it('validates like response schema', () => {
    const likedResult = postLikeResponseSchema.safeParse({
      id: 'post-1',
      liked: true,
      likesCount: 11,
    });
    expect(likedResult.success).toBe(true);

    const unlikedResult = postLikeResponseSchema.safeParse({
      id: 'post-1',
      liked: false,
      likesCount: 0,
    });
    expect(unlikedResult.success).toBe(true);
  });

  it('rejects negative like count in like response', () => {
    const result = postLikeResponseSchema.safeParse({
      id: 'post-1',
      liked: false,
      likesCount: -1,
    });
    expect(result.success).toBe(false);
  });

  it('validates share response schema', () => {
    const result = postShareResponseSchema.safeParse({
      id: 'post-1',
      shareUrl: '/feed#post-1',
      sharesCount: 5,
    });
    expect(result.success).toBe(true);
  });

  it('validates pagination query schema defaults', () => {
    const result = postsQuerySchema.parse({});
    expect(result).toEqual({ page: 1, limit: 20 });
  });

  it('validates paginated posts schema', () => {
    const result = paginatedPostsSchema.safeParse({
      items: [validPost],
      posts: [validPost],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
    expect(result.success).toBe(true);
  });

  it('validates create post input with content', () => {
    const result = createPostInputSchema.safeParse({
      body: 'Exploring new cafes today!',
      title: 'Cafe hopping',
    });
    expect(result.success).toBe(true);
  });

  it('validates create post input with only photos', () => {
    const result = createPostInputSchema.safeParse({
      photos: ['https://example.com/photo1.webp'],
    });
    expect(result.success).toBe(true);
  });

  it('rejects create post input when both text and photos are empty', () => {
    const result = createPostInputSchema.safeParse({
      body: '   ',
      photos: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid location URL in create post input', () => {
    const result = createPostInputSchema.safeParse({
      body: 'Post content',
      location: 'Phnom Penh',
      locationUrl: 'invalid-url',
    });
    expect(result.success).toBe(false);
  });

  it('rejects location URL without location name in create post input', () => {
    const result = createPostInputSchema.safeParse({
      body: 'Post content',
      location: '',
      locationUrl: 'https://maps.google.com/?q=PP',
    });
    expect(result.success).toBe(false);
  });
});
