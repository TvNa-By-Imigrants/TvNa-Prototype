import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api';
import {
  fetchPostById,
  recordPostShare,
  togglePostLike,
} from '@/lib/posts-api';

vi.mock('@/lib/api', () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(apiRequest);

const post = {
  id: 'feed-1',
  userId: 'user-chayy',
  title: '1000 bags of smile',
  description: 'Come volunteer this weekend!',
  image: 'https://example.com/cover.webp',
  photos: ['https://example.com/cover.webp'],
  location: 'CADT, Chroy Changvar',
  locationUrl: null,
  tags: ['#Community', '#Volunteer'],
  stats: {
    likes: 210,
    comments: 18,
    views: 2400,
    shares: 5,
  },
  author: {
    id: 'user-chayy',
    name: 'Chayy',
    handle: '@chayy',
    avatar: 'https://example.com/chayy.webp',
    verified: true,
  },
  liked: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('posts-api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches a single post by id and parses enveloped payload', async () => {
    mockedApiRequest.mockResolvedValueOnce({ post });

    const result = await fetchPostById('feed / 1');

    expect(result).toEqual(post);
    expect(mockedApiRequest).toHaveBeenCalledWith('/api/v1/posts/feed%20%2F%201');
  });

  it('toggles post like status with POST request', async () => {
    const likeResponse = { id: 'feed-1', liked: true, likesCount: 211 };
    mockedApiRequest.mockResolvedValueOnce(likeResponse);

    const result = await togglePostLike('feed-1');

    expect(result).toEqual(likeResponse);
    expect(mockedApiRequest).toHaveBeenCalledWith('/api/v1/posts/feed-1/like', {
      method: 'POST',
    });
  });

  it('records post share with POST request', async () => {
    const shareResponse = {
      id: 'feed-1',
      shareUrl: '/feed#feed-1',
      sharesCount: 6,
    };
    mockedApiRequest.mockResolvedValueOnce(shareResponse);

    const result = await recordPostShare('feed-1');

    expect(result).toEqual(shareResponse);
    expect(mockedApiRequest).toHaveBeenCalledWith('/api/v1/posts/feed-1/share', {
      method: 'POST',
    });
  });

  it('rejects unexpected post payload format', async () => {
    mockedApiRequest.mockResolvedValueOnce({ post: { id: 'invalid' } });

    await expect(fetchPostById('feed-1')).rejects.toThrow(
      'The server returned an unexpected post payload',
    );
  });
});
