import {
  commentSchema,
  commentsListSchema,
  type Comment,
  type CommentsList,
} from '@repo/contracts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import { domainError, type DomainError } from '../shared/errors.ts';
import { err, ok, type Result } from '../shared/result.ts';

export type CommentJoinRow = {
  id: string;
  post_id: string;
  text: string;
  created_at: Date | string;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
};

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function mapCommentRow(row: CommentJoinRow): Result<Comment, DomainError> {
  const candidate = {
    id: row.id,
    postId: row.post_id,
    text: row.text,
    author: {
      id: row.author_id,
      name: row.author_name,
      avatar: row.author_avatar ?? null,
    },
    createdAt: toIso(row.created_at),
  };

  const parsed = commentSchema.safeParse(candidate);
  if (!parsed.success) {
    return err(
      domainError(
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        `Invalid comment row in database: ${parsed.error.issues[0]?.message}`,
        500,
      ),
    );
  }

  return ok(parsed.data);
}

export function mapCommentsList(
  rows: CommentJoinRow[],
  total: number,
): Result<CommentsList, DomainError> {
  const items: Comment[] = [];
  for (const row of rows) {
    const mapped = mapCommentRow(row);
    if (!mapped.ok) return mapped;
    items.push(mapped.value);
  }

  const parsed = commentsListSchema.safeParse({ items, total });
  if (!parsed.success) {
    return err(
      domainError(
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        'Invalid comments list in database',
        500,
      ),
    );
  }

  return ok(parsed.data);
}
