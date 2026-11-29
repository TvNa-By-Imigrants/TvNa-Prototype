import { describe, expect, it } from 'vitest';
import {
  computeLikeToggle,
  mapPostRow,
  type PostJoinRow,
} from '../../../../src/domain/posts/posts.ts';

const postDate = new Date('2026-01-01T00:00:00.000Z');

function createRow(overrides: Partial<PostJoinRow> = {}): PostJoinRow {
  return {
    id: 'post-1',
    user_id: 'user-dara',
    title: 'Russian Market Thrift',
    description: 'Great vintage finds this weekend!',
    image: 'https://example.com/cover.webp',
    photos: ['https://example.com/cover.webp'],
    location: 'Russian Market (TTP)',
    location_url: 'https://maps.google.com/?q=TTP',
    tags: ['#Vintage', '#Thrift'],
    likes_count: 10,
    comments_count: 3,
    views_count: 120,
    shares_count: 5,
    created_at: postDate,
    updated_at: postDate,
    author_id: 'user-dara',
    author_name: 'Dara',
    author_handle: '@dara',
    author_image: 'https://example.com/dara.webp',
    author_role: 'admin',
    liked_by_user: false,
    ...overrides,
  };
}

describe('computeLikeToggle', () => {
  it('increments likes count when liking an unliked post', () => {
    const result = computeLikeToggle(10, false);
    expect(result).toEqual({ nextLiked: true, nextLikesCount: 11 });
  });

  it('decrements likes count when unliking an already-liked post', () => {
    const result = computeLikeToggle(10, true);
    expect(result).toEqual({ nextLiked: false, nextLikesCount: 9 });
  });

  it('bounds likes count at 0 when unliking with 0 count', () => {
    const result = computeLikeToggle(0, true);
    expect(result).toEqual({ nextLiked: false, nextLikesCount: 0 });
  });
});

describe('mapPostRow', () => {
  it('maps a valid joined database row to a Post contract model', () => {
    const row = createRow();
    const result = mapPostRow(row, 'user-other');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value).toEqual({
      id: 'post-1',
      userId: 'user-dara',
      title: 'Russian Market Thrift',
      description: 'Great vintage finds this weekend!',
      image: 'https://example.com/cover.webp',
      photos: ['https://example.com/cover.webp'],
      location: 'Russian Market (TTP)',
      locationUrl: 'https://maps.google.com/?q=TTP',
      tags: ['#Vintage', '#Thrift'],
      stats: {
        likes: 10,
        comments: 3,
        views: 120,
        shares: 5,
      },
      author: {
        id: 'user-dara',
        name: 'Dara',
        handle: '@dara',
        avatar: 'https://example.com/dara.webp',
        verified: true,
      },
      liked: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('resolves liked as true when liked_by_user is true for requesting user', () => {
    const row = createRow({ liked_by_user: true });
    const result = mapPostRow(row, 'user-dara');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.liked).toBe(true);
  });

  it('resolves liked as false when requesting user is omitted (public access)', () => {
    const row = createRow({ liked_by_user: true });
    const result = mapPostRow(row);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.liked).toBe(false);
  });
});
