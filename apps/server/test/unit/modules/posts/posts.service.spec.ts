import { Effect } from 'effect';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { PostsService } from '../../../../src/modules/posts/posts.service.ts';
import { runEffect, runEffectResult } from '../../../support/effect-test.ts';

const postDate = new Date('2026-01-01T00:00:00.000Z');

function createDb(executeResults: unknown[]) {
  const execute = vi.fn(async () => executeResults.shift() ?? { rows: [] });
  const tx = { execute };
  const db = {
    execute,
    transaction: vi.fn(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
  };
  return { db, execute };
}

function joinedPostRow(overrides: Record<string, unknown> = {}) {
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
    likes_count: 5,
    comments_count: 2,
    views_count: 100,
    shares_count: 3,
    created_at: postDate,
    updated_at: postDate,
    author_id: 'user-dara',
    author_name: 'Dara',
    author_handle: '@dara',
    author_image: 'https://example.com/dara.webp',
    author_role: 'user',
    liked_by_user: false,
    ...overrides,
  };
}

describe('PostsService.list', () => {
  it('returns a paginated list of posts with author details and like counts', async () => {
    const { db } = createDb([
      { rows: [{ count: 1 }] }, // count(*)
      { rows: [joinedPostRow()] }, // select posts
    ]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.list({ page: 1, limit: 10 }));

    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
    expect(result.totalPages).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      id: 'post-1',
      title: 'Russian Market Thrift',
      description: 'Great vintage finds this weekend!',
      author: {
        id: 'user-dara',
        name: 'Dara',
        handle: '@dara',
      },
      stats: {
        likes: 5,
        comments: 2,
        views: 100,
        shares: 3,
      },
      liked: false,
    });
  });

  it('reflects liked status when requesting user liked a post in the feed', async () => {
    const { db } = createDb([
      { rows: [{ count: 1 }] },
      { rows: [joinedPostRow({ liked_by_user: true })] },
    ]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.list({ page: 1, limit: 10 }, 'user-dara'));

    expect(result.items[0]?.liked).toBe(true);
  });
});

describe('PostsService.listFollowing', () => {
  it('returns posts from accounts the user follows', async () => {
    const { db } = createDb([
      { rows: [{ count: 1 }] }, // count(*)
      { rows: [joinedPostRow()] }, // select posts
    ]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.listFollowing('user-1', { page: 1, limit: 10 }));

    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ id: 'post-1', title: 'Russian Market Thrift' });
  });
});

function photo(index: number): string {
  return `https://res.cloudinary.com/demo/image/upload/v123/photos/p${index}.png`;
}

function uploadsStub() {
  return { verifyForWrite: vi.fn() } as never;
}

function createUploadsMock() {
  return {
    verifyForWrite: vi.fn(
      (
        _userId: string,
        input: { secureUrl: string },
      ): Effect.Effect<{ secureUrl: string; publicId: string }, unknown> =>
        Effect.succeed({ secureUrl: input.secureUrl, publicId: 'verified' }),
    ),
  };
}

describe('PostsService.create', () => {
  it('verifies uploads and inserts post into database and returns created post', async () => {
    const { db, execute } = createDb([
      { rows: [] }, // insert
      { rows: [joinedPostRow({ id: 'post-new', title: 'New Thrift Spot' })] }, // getById lookup
    ]);
    const uploads = createUploadsMock();
    const service = new PostsService(db as never, uploads as never);

    const result = await runEffect(
      service.create('user-dara', {
        title: 'New Thrift Spot',
        body: 'Check out this hidden gem in Toul Kork!',
        image: photo(1),
        photos: [photo(1)],
        photoUploadReceipts: ['receipt-1'],
      }),
    );

    expect(result.id).toBe('post-new');
    expect(result.title).toBe('New Thrift Spot');
    expect(uploads.verifyForWrite).toHaveBeenCalledWith('user-dara', {
      purpose: 'post',
      secureUrl: photo(1),
      uploadReceipt: 'receipt-1',
    });
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('checks receipts in photo order and stores verified URLs', async () => {
    const { db, execute } = createDb([
      { rows: [] }, // insert
      { rows: [joinedPostRow({ id: 'post-new', image: photo(2), photos: [photo(1), photo(2)] })] },
    ]);
    const uploads = createUploadsMock();
    const service = new PostsService(db as never, uploads as never);

    await runEffect(
      service.create('user-dara', {
        body: 'Two photos',
        image: photo(1),
        photos: [photo(1), photo(2)],
        photoUploadReceipts: ['receipt-1', 'receipt-2'],
      }),
    );

    expect(uploads.verifyForWrite).toHaveBeenCalledWith('user-dara', {
      purpose: 'post',
      secureUrl: photo(1),
      uploadReceipt: 'receipt-1',
    });
    expect(uploads.verifyForWrite).toHaveBeenCalledWith('user-dara', {
      purpose: 'post',
      secureUrl: photo(2),
      uploadReceipt: 'receipt-2',
    });
    const insert = new PgDialect().sqlToQuery(
      (execute.mock.calls[0] as unknown as [SQL])[0],
    );
    expect(JSON.stringify(insert.params)).toContain(photo(1));
    expect(JSON.stringify(insert.params)).toContain(photo(2));
  });

  it('rejects external and Base64 photo URLs before writing', async () => {
    const { db, execute } = createDb([]);
    const uploads = createUploadsMock();
    const service = new PostsService(db as never, uploads as never);

    const result = await runEffectResult(
      service.create('user-dara', {
        body: 'Bad photo',
        photos: ['https://example.com/p1.webp'],
        photoUploadReceipts: ['receipt-1'],
      }),
    );

    expect(result).toMatchObject({ _tag: 'Failure' });
    expect(uploads.verifyForWrite).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects the write when a receipt fails verification', async () => {
    const { db, execute } = createDb([]);
    const uploads = createUploadsMock();
    uploads.verifyForWrite.mockReturnValueOnce(
      Effect.fail({ code: 'UPLOAD_RECEIPT_INVALID', statusCode: 400 }),
    );
    const service = new PostsService(db as never, uploads as never);

    const result = await runEffectResult(
      service.create('user-dara', {
        body: 'Bad receipt',
        image: photo(1),
        photos: [photo(1)],
        photoUploadReceipts: ['tampered'],
      }),
    );

    expect(result).toMatchObject({
      _tag: 'Failure',
      failure: { code: 'UPLOAD_RECEIPT_INVALID' },
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it('still creates text-only posts without uploads', async () => {
    const { db, execute } = createDb([
      { rows: [] },
      { rows: [joinedPostRow({ id: 'post-text', title: 'Text only' })] },
    ]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(
      service.create('user-dara', { body: 'Text only' }),
    );

    expect(result.id).toBe('post-text');
    expect(execute).toHaveBeenCalledTimes(2);
  });
});

describe('PostsService.toggleLike', () => {
  it('fails with POST_NOT_FOUND when post does not exist', async () => {
    const { db } = createDb([
      { rows: [] }, // post lookup
    ]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffectResult(service.toggleLike('post-missing', 'user-1'));

    expect(result).toMatchObject({
      _tag: 'Failure',
      failure: { code: 'POST_NOT_FOUND', statusCode: 404 },
    });
  });

  it('atomically adds a like when not previously liked', async () => {
    const { db, execute } = createDb([
      { rows: [{ id: 'post-1', likes_count: 5, user_id: 'user-dara' }] }, // post lock
      { rows: [] }, // like check (empty -> not liked)
      { rows: [] }, // insert like
      { rows: [] }, // update post count
      { rows: [] }, // insert like notification
    ]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.toggleLike('post-1', 'user-1'));

    expect(result).toEqual({
      id: 'post-1',
      liked: true,
      likesCount: 6,
    });
    expect(execute).toHaveBeenCalledTimes(5);
  });

  it('atomically removes a like when already liked', async () => {
    const { db, execute } = createDb([
      { rows: [{ id: 'post-1', likes_count: 5, user_id: 'user-dara' }] }, // post lock
      { rows: [{ id: 'like-1' }] }, // like check (exists)
      { rows: [] }, // delete like
      { rows: [] }, // update post count
    ]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.toggleLike('post-1', 'user-1'));

    expect(result).toEqual({
      id: 'post-1',
      liked: false,
      likesCount: 4,
    });
    expect(execute).toHaveBeenCalledTimes(4);
  });
});

describe('PostsService.getById', () => {
  it('fails with POST_NOT_FOUND when post is not found', async () => {
    const { db } = createDb([{ rows: [] }]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffectResult(service.getById('post-missing'));

    expect(result).toMatchObject({
      _tag: 'Failure',
      failure: { code: 'POST_NOT_FOUND', statusCode: 404 },
    });
  });

  it('retrieves single post for direct share links without user context', async () => {
    const { db } = createDb([{ rows: [joinedPostRow()] }]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.getById('post-1'));

    expect(result).toMatchObject({
      id: 'post-1',
      title: 'Russian Market Thrift',
      description: 'Great vintage finds this weekend!',
      liked: false,
      stats: { likes: 5, comments: 2, views: 100, shares: 3 },
    });
  });

  it('populates liked: true when authenticated user previously liked the post', async () => {
    const { db } = createDb([{ rows: [joinedPostRow({ liked_by_user: true })] }]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.getById('post-1', 'user-dara'));

    expect(result.liked).toBe(true);
  });
});

describe('PostsService.recordShare', () => {
  it('fails with POST_NOT_FOUND when sharing non-existent post', async () => {
    const { db } = createDb([{ rows: [] }]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffectResult(service.recordShare('post-missing'));

    expect(result).toMatchObject({
      _tag: 'Failure',
      failure: { code: 'POST_NOT_FOUND', statusCode: 404 },
    });
  });

  it('increments share count and returns share URL payload', async () => {
    const { db } = createDb([{ rows: [{ id: 'post-1', shares_count: 4 }] }]);
    const service = new PostsService(db as never, uploadsStub());

    const result = await runEffect(service.recordShare('post-1'));

    expect(result).toEqual({
      id: 'post-1',
      shareUrl: '/feed#post-1',
      sharesCount: 4,
    });
  });
});
