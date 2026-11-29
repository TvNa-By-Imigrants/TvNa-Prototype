import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Effect } from 'effect';
import { sql } from 'drizzle-orm';
import { InjectDrizzle } from '@nest-native/drizzle';
import type { Comment, CommentsList } from '@repo/contracts';
import { createCommentInputSchema } from '@repo/contracts';
import { extractRows } from '../../common/db.ts';
import {
  DbFailure,
  fromResult,
  parse,
  runInTransaction,
  tryDb,
  withResilience,
  type ValidationFailure,
} from '../../common/effect/index.ts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import type { AppDatabase } from '../../database.ts';
import { domainError, type DomainError } from '../../domain/shared/errors.ts';
import {
  mapCommentRow,
  mapCommentsList,
  type CommentJoinRow,
} from '../../domain/comments/comments.ts';

export type CommentsError = DomainError | DbFailure | ValidationFailure;

function selectCommentRows(
  db: AppDatabase,
  filter: { postId: string } | { id: string },
): Effect.Effect<CommentJoinRow[], DbFailure> {
  const condition =
    'postId' in filter
      ? sql`c.post_id = ${filter.postId}`
      : sql`c.id = ${filter.id}`;
  return tryDb(() =>
    db.execute(sql`
      select
        c.id,
        c.post_id,
        c.text,
        c.created_at,
        u.id as author_id,
        u.name as author_name,
        u.image as author_avatar
      from comment c
      inner join "user" u on u.id = c.user_id
      where ${condition}
      order by c.created_at asc
    `),
  ).pipe(
    Effect.map((result) => extractRows<CommentJoinRow>(result)),
  );
}

@Injectable()
export class CommentsService {
  constructor(@InjectDrizzle() private readonly db: AppDatabase) {}

  list(postId: string): Effect.Effect<CommentsList, CommentsError> {
    const self = this;
    return withResilience(
      Effect.gen(function* () {
        const rows = yield* selectCommentRows(self.db, { postId });
        const total = rows.length;
        return yield* fromResult(mapCommentsList(rows, total));
      }),
      { idempotent: true, timeoutMs: 5000 },
    );
  }

  create(
    userId: string,
    postId: string,
    rawInput: unknown,
  ): Effect.Effect<Comment, CommentsError> {
    const self = this;
    return Effect.gen(function* () {
      const input = yield* parse(createCommentInputSchema, rawInput);
      const text = input.text.trim();
      const id = randomUUID();

      yield* runInTransaction(self.db, (tx) =>
        Effect.gen(function* () {
          const postRows = extractRows<{ id: string; user_id: string }>(
            yield* tryDb(() =>
              tx.execute(sql`
                select id, user_id from post where id = ${postId} for update
              `),
            ),
          );
          if (postRows.length === 0) {
            return yield* Effect.fail(
              domainError(ERROR_CODES.POST_NOT_FOUND, 'Post not found', 404),
            );
          }
          const authorId = postRows[0]!.user_id;

          yield* tryDb(() =>
            tx.execute(sql`
              insert into comment (id, post_id, user_id, text, created_at, updated_at)
              values (${id}, ${postId}, ${userId}, ${text}, now(), now())
            `),
          );

          yield* tryDb(() =>
            tx.execute(sql`
              update post set comments_count = comments_count + 1, updated_at = now()
              where id = ${postId}
            `),
          );

          if (authorId !== userId) {
            yield* tryDb(() =>
              tx.execute(sql`
                insert into notification
                  (id, recipient_user_id, actor_user_id, kind, post_id, excerpt, read, created_at)
                values
                  (${randomUUID()}, ${authorId}, ${userId}, 'comment', ${postId},
                   ${text.slice(0, 100)}, false, now())
              `),
            );
          }
        }),
      );

      const rows = yield* selectCommentRows(self.db, { id });
      const row = rows[0];
      if (!row) {
        return yield* Effect.fail(
          domainError(
            ERROR_CODES.INTERNAL_SERVER_ERROR,
            'Comment insert returned no rows',
            500,
          ),
        );
      }
      return yield* fromResult(mapCommentRow(row));
    });
  }

  remove(commentId: string, userId: string): Effect.Effect<void, CommentsError> {
    const self = this;
    return Effect.gen(function* () {
      const deleted = extractRows<{ id: string; post_id: string }>(
        yield* tryDb(() =>
          self.db.execute(sql`
            delete from comment
            where id = ${commentId} and user_id = ${userId}
            returning id, post_id
          `),
        ),
      );
      if (deleted.length === 0) {
        return yield* Effect.fail(
          domainError(ERROR_CODES.COMMENT_NOT_FOUND, 'Comment not found', 404),
        );
      }

      yield* tryDb(() =>
        self.db.execute(sql`
          update post set comments_count = greatest(comments_count - 1, 0), updated_at = now()
          where id = ${deleted[0]!.post_id}
        `),
      );
    });
  }
}
