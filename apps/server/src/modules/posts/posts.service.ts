import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Effect } from 'effect';
import { sql } from 'drizzle-orm';
import { InjectDrizzle } from '@nest-native/drizzle';
import type {
  PaginatedPosts,
  Post,
  PostLikeResponse,
  PostShareResponse,
} from '@repo/contracts';
import { createPostInputSchema } from '@repo/contracts';
import { extractRows } from '../../common/db.ts';
import {
  DbFailure,
  fromResult,
  parse,
  runInTransaction,
  tryDb,
  type ValidationFailure,
} from '../../common/effect/index.ts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import type { AppDatabase } from '../../database.ts';
import { domainError, type DomainError } from '../../domain/shared/errors.ts';
import {
  calculatePagination,
  computeLikeToggle,
  mapPostRow,
  validatePostsQuery,
  type PostJoinRow,
} from '../../domain/posts/posts.ts';

export type PostsError = DomainError | DbFailure | ValidationFailure;

@Injectable()
export class PostsService {
  constructor(@InjectDrizzle() private readonly db: AppDatabase) {}

  list(
    rawQuery: unknown,
    requestingUserId?: string,
  ): Effect.Effect<PaginatedPosts, PostsError> {
    const self = this;
    return Effect.gen(function* () {
      const query = yield* fromResult(validatePostsQuery(rawQuery));

      const countResult = extractRows<{ count: string | number }>(
        yield* tryDb(() =>
          self.db.execute(sql`
            select count(*)::int as count from post
          `),
        ),
      );
      const total = Number(countResult[0]?.count ?? 0);
      const { totalPages, validPage, offset, safeLimit } = calculatePagination(
        total,
        query.page,
        query.limit,
      );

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
            order by p.created_at desc
            limit ${safeLimit}
            offset ${offset}
          `),
        ),
      );

      const items: Post[] = [];
      for (const row of rows) {
        const post = yield* fromResult(mapPostRow(row, requestingUserId));
        items.push(post);
      }

      return {
        items,
        posts: items,
        total,
        page: validPage,
        limit: safeLimit,
        totalPages,
      };
    });
  }

  create(
    userId: string,
    rawInput: unknown,
  ): Effect.Effect<Post, PostsError> {
    const self = this;
    return Effect.gen(function* () {
      const input = yield* parse(createPostInputSchema, rawInput);
      const id = randomUUID();
      const description = (input.description ?? input.body ?? '').trim();
      const image =
        input.image && input.image.trim().length > 0
          ? input.image.trim()
          : input.photos && input.photos.length > 0
            ? input.photos[0]!
            : '';

      yield* tryDb(() =>
        self.db.execute(sql`
          insert into post (
            id,
            user_id,
            title,
            description,
            image,
            photos,
            location,
            location_url,
            tags,
            likes_count,
            comments_count,
            views_count,
            shares_count,
            created_at,
            updated_at
          ) values (
            ${id},
            ${userId},
            ${input.title ?? ''},
            ${description},
            ${image},
            ${input.photos ?? []},
            ${input.location ?? null},
            ${input.locationUrl ?? null},
            ${input.tags ?? []},
            0,
            0,
            0,
            0,
            now(),
            now()
          )
        `),
      );

      return yield* self.getById(id, userId);
    });
  }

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
