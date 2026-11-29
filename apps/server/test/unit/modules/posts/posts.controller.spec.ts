import { Effect } from 'effect';
import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PostsController } from '../../../../src/modules/posts/posts.controller.ts';

function createController() {
  const service = {
    list: vi.fn(),
    create: vi.fn(),
    toggleLike: vi.fn(),
    getById: vi.fn(),
    recordShare: vi.fn(),
  };
  return { controller: new PostsController(service as never), service };
}

const post = {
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
};

const paginatedPosts = {
  items: [post],
  posts: [post],
  total: 1,
  page: 1,
  limit: 20,
  totalPages: 1,
};

const authenticatedRequest = { user: { id: 'user-2' } } as never;
const guestRequest = {} as never;

describe('PostsController', () => {
  it('returns a paginated list of posts for guests', async () => {
    const { controller, service } = createController();
    service.list.mockReturnValue(Effect.succeed(paginatedPosts));

    const result = await controller.list('1', '20', guestRequest);

    expect(result).toEqual(paginatedPosts);
    expect(service.list).toHaveBeenCalledWith({ page: 1, limit: 20 }, undefined);
  });

  it('passes requesting user to list to resolve liked status', async () => {
    const { controller, service } = createController();
    service.list.mockReturnValue(Effect.succeed(paginatedPosts));

    await controller.list('2', '10', authenticatedRequest);

    expect(service.list).toHaveBeenCalledWith({ page: 2, limit: 10 }, 'user-2');
  });

  it('creates a post for the authenticated user and returns created post', async () => {
    const { controller, service } = createController();
    service.create.mockReturnValue(Effect.succeed(post));

    const input = {
      title: 'New post',
      body: 'Fresh update from Phnom Penh',
      image: '',
      photos: [],
      tags: [],
    };

    const result = await controller.create(input, authenticatedRequest);

    expect(result).toEqual({ post });
    expect(service.create).toHaveBeenCalledWith('user-2', input);
  });

  it('rejects unauthenticated post creation with UnauthorizedException', async () => {
    const { controller, service } = createController();

    const input = {
      title: '',
      body: 'Trying to post without logging in',
      image: '',
      photos: [],
      tags: [],
    };

    await expect(controller.create(input, guestRequest)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(service.create).not.toHaveBeenCalled();
  });

  it('toggles post like for authenticated user', async () => {
    const { controller, service } = createController();
    service.toggleLike.mockReturnValue(
      Effect.succeed({ id: 'post-1', liked: true, likesCount: 11 }),
    );

    const result = await controller.toggleLike('post-1', authenticatedRequest);

    expect(result).toEqual({ id: 'post-1', liked: true, likesCount: 11 });
    expect(service.toggleLike).toHaveBeenCalledWith('post-1', 'user-2');
  });

  it('rejects unauthenticated like requests with UnauthorizedException', async () => {
    const { controller, service } = createController();

    await expect(controller.toggleLike('post-1', guestRequest)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(service.toggleLike).not.toHaveBeenCalled();
  });

  it('retrieves single post for direct share links without authentication', async () => {
    const { controller, service } = createController();
    service.getById.mockReturnValue(Effect.succeed(post));

    const result = await controller.findOne('post-1', guestRequest);

    expect(result).toEqual({ post });
    expect(service.getById).toHaveBeenCalledWith('post-1', undefined);
  });

  it('passes requesting user ID to single post retrieval when authenticated', async () => {
    const { controller, service } = createController();
    service.getById.mockReturnValue(Effect.succeed({ ...post, liked: true }));

    const result = await controller.findOne('post-1', authenticatedRequest);

    expect(result).toEqual({ post: { ...post, liked: true } });
    expect(service.getById).toHaveBeenCalledWith('post-1', 'user-2');
  });

  it('records post share and returns share response', async () => {
    const { controller, service } = createController();
    service.recordShare.mockReturnValue(
      Effect.succeed({ id: 'post-1', shareUrl: '/feed#post-1', sharesCount: 6 }),
    );

    const result = await controller.share('post-1');

    expect(result).toEqual({
      id: 'post-1',
      shareUrl: '/feed#post-1',
      sharesCount: 6,
    });
    expect(service.recordShare).toHaveBeenCalledWith('post-1');
  });
});
