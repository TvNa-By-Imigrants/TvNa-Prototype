import { describe, expect, it } from 'vitest';
import {
  mapCommentRow,
  mapCommentsList,
  type CommentJoinRow,
} from '../../../../src/domain/comments/comments.ts';

const commentDate = new Date('2026-01-01T00:00:00.000Z');

function createRow(overrides: Partial<CommentJoinRow> = {}): CommentJoinRow {
  return {
    id: 'comment-1',
    post_id: 'post-1',
    text: 'Great find!',
    created_at: commentDate,
    author_id: 'user-dara',
    author_name: 'Dara',
    author_avatar: null,
    ...overrides,
  };
}

describe('mapCommentRow', () => {
  it('maps a joined comment row to the Comment contract model', () => {
    const result = mapCommentRow(createRow());

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value).toEqual({
      id: 'comment-1',
      postId: 'post-1',
      text: 'Great find!',
      author: { id: 'user-dara', name: 'Dara', avatar: null },
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('defaults a missing avatar to null', () => {
    const result = mapCommentRow(createRow({ author_avatar: undefined as never }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.author.avatar).toBeNull();
  });
});

describe('mapCommentsList', () => {
  it('maps a list of rows and the total count', () => {
    const result = mapCommentsList([createRow()], 1);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({
      items: [
        {
          id: 'comment-1',
          postId: 'post-1',
          text: 'Great find!',
          author: { id: 'user-dara', name: 'Dara', avatar: null },
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
    });
  });
});
