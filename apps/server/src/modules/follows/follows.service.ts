import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Effect } from 'effect';
import { sql } from 'drizzle-orm';
import { InjectDrizzle } from '@nest-native/drizzle';
import type { FollowStatus, FollowToggleResponse } from '@repo/contracts';
import { extractRows } from '../../common/db.ts';
import {
  DbFailure,
  runInTransaction,
  tryDb,
  withResilience,
} from '../../common/effect/index.ts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import type { AppDatabase } from '../../database.ts';
import { domainError, type DomainError } from '../../domain/shared/errors.ts';

export type FollowsError = DomainError | DbFailure;

type FollowCountsRow = {
  followers_count: number;
  following_count: number;
};

@Injectable()
export class FollowsService {
  constructor(@InjectDrizzle() private readonly db: AppDatabase) {}

  status(
    targetUserId: string,
    requestingUserId?: string,
  ): Effect.Effect<FollowStatus, FollowsError> {
    const self = this;
    if (!requestingUserId) return Effect.succeed({ following: false });
    return withResilience(
      Effect.gen(function* () {
        const rows = extractRows<{ follower_id: string }>(
          yield* tryDb(() =>
            self.db.execute(sql`
              select follower_id from follow
              where follower_id = ${requestingUserId} and following_id = ${targetUserId}
              limit 1
            `),
          ),
        );
        return { following: rows.length > 0 };
      }),
      { idempotent: true },
    );
  }

  toggle(
    userId: string,
    targetUserId: string,
  ): Effect.Effect<FollowToggleResponse, FollowsError> {
    const self = this;
    if (userId === targetUserId) {
      return Effect.fail(
        domainError(ERROR_CODES.VALIDATION_ERROR, 'You cannot follow yourself', 400),
      );
    }

    return runInTransaction(self.db, (tx) =>
      Effect.gen(function* () {
        const targetRows = extractRows<{ id: string; followers_count: number }>(
          yield* tryDb(() =>
            tx.execute(sql`
              select id, followers_count from "user"
              where id = ${targetUserId}
              for update
            `),
          ),
        );
        if (targetRows.length === 0) {
          return yield* Effect.fail(
            domainError(ERROR_CODES.USER_NOT_FOUND, 'User not found', 404),
          );
        }

        const existing = extractRows<{ follower_id: string }>(
          yield* tryDb(() =>
            tx.execute(sql`
              select follower_id from follow
              where follower_id = ${userId} and following_id = ${targetUserId}
            `),
          ),
        );
        const alreadyFollowing = existing.length > 0;

        if (alreadyFollowing) {
          yield* tryDb(() =>
            tx.execute(sql`
              delete from follow
              where follower_id = ${userId} and following_id = ${targetUserId}
            `),
          );
          yield* tryDb(() =>
            tx.execute(sql`
              update "user" set followers_count = greatest(followers_count - 1, 0)
              where id = ${targetUserId}
            `),
          );
          yield* tryDb(() =>
            tx.execute(sql`
              update "user" set following_count = greatest(following_count - 1, 0)
              where id = ${userId}
            `),
          );
        } else {
          yield* tryDb(() =>
            tx.execute(sql`
              insert into follow (follower_id, following_id, created_at)
              values (${userId}, ${targetUserId}, now())
            `),
          );
          yield* tryDb(() =>
            tx.execute(sql`
              update "user" set followers_count = followers_count + 1
              where id = ${targetUserId}
            `),
          );
          yield* tryDb(() =>
            tx.execute(sql`
              update "user" set following_count = following_count + 1
              where id = ${userId}
            `),
          );
          yield* tryDb(() =>
            tx.execute(sql`
              insert into notification
                (id, recipient_user_id, actor_user_id, kind, read, created_at)
              values
                (${randomUUID()}, ${targetUserId}, ${userId}, 'follow', false, now())
            `),
          );
        }

        const counts = extractRows<FollowCountsRow>(
          yield* tryDb(() =>
            tx.execute(sql`
              select followers_count, following_count from "user"
              where id = ${targetUserId}
            `),
          ),
        );

        return {
          following: !alreadyFollowing,
          followersCount: Number(counts[0]?.followers_count ?? 0),
          followingCount: Number(counts[0]?.following_count ?? 0),
        };
      }),
    );
  }
}
