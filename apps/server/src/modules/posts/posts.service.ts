import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Effect } from 'effect';
import { sql } from 'drizzle-orm';
import { InjectDrizzle } from '@nest-native/drizzle';
import type { Post, PostLikeResponse, PostShareResponse } from '@repo/contracts';
import { extractRows } from '../../common/db.ts';
import {
  DbFailure,
  fromResult,
  runInTransaction,
  tryDb,
} from '../../common/effect/index.ts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import type { AppDatabase } from '../../database.ts';
import { domainError, type DomainError } from '../../domain/shared/errors.ts';
import {
  computeLikeToggle,
  mapPostRow,
  type PostJoinRow,
} from '../../domain/posts/posts.ts';

export type PostsError = DomainError | DbFailure;

@Injectable()
export class PostsService {
  constructor(@InjectDrizzle() private readonly db: AppDatabase) {}

  toggleLike(
    postId: string,
    userId: string,
  ): Effect.Effect<PostLikeResponse, PostsError> {
    const self = this;
    return runInTransaction(self.db, (tx) =>
      Effect.gen(function* () {
        const postRows = extractRows<{ id: string; likes_count: number }>(
          yield* tryDb(() =>
            tx.execute(sql`
              select id, likes_count from post where id = ${postId} for update
            `),
          ),
        );

        if (postRows.length === 0) {
          return yield* Effect.fail(
            domainError(ERROR_CODES.POST_NOT_FOUND, 'Post not found', 404),
          );
        }

        const currentLikesCount = Number(postRows[0]!.likes_count);

        const existingLikes = extractRows<{ id: string }>(
          yield* tryDb(() =>
            tx.execute(sql`
              select id from post_like where post_id = ${postId} and user_id = ${userId}
            `),
          ),
        );

        const alreadyLiked = existingLikes.length > 0;
        const { nextLiked, nextLikesCount } = computeLikeToggle(
          currentLikesCount,
          alreadyLiked,
        );

        if (alreadyLiked) {
          yield* tryDb(() =>
            tx.execute(sql`
              delete from post_like where post_id = ${postId} and user_id = ${userId}
            `),
          );
        } else {
          const likeId = randomUUID();
          yield* tryDb(() =>
            tx.execute(sql`
              insert into post_like (id, post_id, user_id, created_at)
              values (${likeId}, ${postId}, ${userId}, now())
            `),
          );
        }

        yield* tryDb(() =>
          tx.execute(sql`
            update post
            set likes_count = ${nextLikesCount}, updated_at = now()
            where id = ${postId}
          `),
        );

        return {
          id: postId,
          liked: nextLiked,
          likesCount: nextLikesCount,
        };
      }),
    );
  }

  getById(
    postId: string,
    requestingUserId?: string,
  ): Effect.Effect<Post, PostsError> {
    const self = this;
    return Effect.gen(function* () {
      const rows = extractRows<PostJoinRow>(
        yield* tryDb(() =>
          self.db.execute(sql`
            select
              p.id,
              p.user_id,
              p.title,
              p.description,
              p.image,
              p.photos,
              p.location,
              p.location_url,
              p.tags,
              p.likes_count,
              p.comments_count,
              p.views_count,
              p.shares_count,
              p.created_at,
              p.updated_at,
              u.id as author_id,
              u.name as author_name,
              u.handle as author_handle,
              u.image as author_image,
              u.role as author_role,
              ${
                requestingUserId
                  ? sql`case when pl.id is not null then true else false end`
                  : sql`false`
              } as liked_by_user
            from post p
            inner join "user" u on u.id = p.user_id
            ${
              requestingUserId
                ? sql`left join post_like pl on pl.post_id = p.id and pl.user_id = ${requestingUserId}`
                : sql``
            }
            where p.id = ${postId}
            limit 1
          `),
        ),
      );

      if (rows.length === 0) {
        return yield* Effect.fail(
          domainError(ERROR_CODES.POST_NOT_FOUND, 'Post not found', 404),
        );
      }

      return yield* fromResult(mapPostRow(rows[0]!, requestingUserId));
    });
  }

  recordShare(postId: string): Effect.Effect<PostShareResponse, PostsError> {
    const self = this;
    return Effect.gen(function* () {
      const updated = extractRows<{ id: string; shares_count: number }>(
        yield* tryDb(() =>
          self.db.execute(sql`
            update post
            set shares_count = shares_count + 1, updated_at = now()
            where id = ${postId}
            returning id, shares_count
          `),
        ),
      );

      if (updated.length === 0) {
        return yield* Effect.fail(
          domainError(ERROR_CODES.POST_NOT_FOUND, 'Post not found', 404),
        );
      }

      const shareUrl = `/feed#${encodeURIComponent(postId)}`;
      return {
        id: postId,
        shareUrl,
        sharesCount: Number(updated[0]!.shares_count),
      };
    });
  }
}
