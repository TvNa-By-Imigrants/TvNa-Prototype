import { describe, expect, it } from 'vitest';
import {
  ERROR_CODES,
  commentResponseSchema,
  commentSchema,
  commentsListSchema,
  createCommentInputSchema,
  markNotificationsReadSchema,
  notificationKindSchema,
  notificationSchema,
  notificationsListSchema,
} from '../src/index.ts';

describe('comments contract', () => {
  it('validates a comment with author details', () => {
    const result = commentSchema.safeParse({
      id: 'comment-1',
      postId: 'post-1',
      text: 'Amazing spot!',
      author: { id: 'user-1', name: 'Dara', avatar: null },
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    expect(result.success).toBe(true);
  });

  it('validates the comment response envelope', () => {
    const result = commentResponseSchema.safeParse({
      comment: {
        id: 'comment-1',
        postId: 'post-1',
        text: 'Amazing spot!',
        author: { id: 'user-1', name: 'Dara', avatar: null },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });
    expect(result.success).toBe(true);
  });

  it('validates a comments list', () => {
    const result = commentsListSchema.safeParse({ items: [], total: 0 });
    expect(result.success).toBe(true);
  });

  it('trims text and enforces a 2000 character limit on create', () => {
    expect(createCommentInputSchema.safeParse({ text: '  hi  ' }).success).toBe(true);
    expect(createCommentInputSchema.safeParse({ text: '' }).success).toBe(false);
    expect(
      createCommentInputSchema.safeParse({ text: 'x'.repeat(2001) }).success,
    ).toBe(false);
  });

  it('exposes COMMENT_NOT_FOUND error code', () => {
    expect(ERROR_CODES.COMMENT_NOT_FOUND).toBe('COMMENT_NOT_FOUND');
  });
});

describe('notifications contract', () => {
  it('validates a notification with actor details', () => {
    const result = notificationSchema.safeParse({
      id: 'notification-1',
      kind: 'like',
      actor: { id: 'user-2', name: 'Sophea', handle: 'sophea', avatar: null },
      postId: 'post-1',
      excerpt: null,
      read: false,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    expect(result.success).toBe(true);
  });

  it('validates a notifications list', () => {
    const result = notificationsListSchema.safeParse({ items: [], total: 0 });
    expect(result.success).toBe(true);
  });

  it('restricts notification kinds to the known set', () => {
    expect(notificationKindSchema.safeParse('like').success).toBe(true);
    expect(notificationKindSchema.safeParse('comment').success).toBe(true);
    expect(notificationKindSchema.safeParse('follow').success).toBe(true);
    expect(notificationKindSchema.safeParse('poke').success).toBe(false);
  });

  it('validates the mark-read input', () => {
    expect(markNotificationsReadSchema.safeParse({ ids: ['a', 'b'] }).success).toBe(true);
    expect(markNotificationsReadSchema.safeParse({ ids: [] }).success).toBe(true);
  });
});
