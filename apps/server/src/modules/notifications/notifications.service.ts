import { Injectable } from '@nestjs/common';
import { Effect } from 'effect';
import { sql } from 'drizzle-orm';
import { InjectDrizzle } from '@nest-native/drizzle';
import type { NotificationsList } from '@repo/contracts';
import { extractRows } from '../../common/db.ts';
import {
  DbFailure,
  fromResult,
  tryDb,
  withResilience,
} from '../../common/effect/index.ts';
import type { AppDatabase } from '../../database.ts';
import type { DomainError } from '../../domain/shared/errors.ts';
import {
  mapNotificationsList,
  type NotificationJoinRow,
} from '../../domain/notifications/notifications.ts';

export type NotificationsError = DomainError | DbFailure;

@Injectable()
export class NotificationsService {
  constructor(@InjectDrizzle() private readonly db: AppDatabase) {}

  list(userId: string): Effect.Effect<NotificationsList, NotificationsError> {
    const self = this;
    return withResilience(
      Effect.gen(function* () {
        const rows = extractRows<NotificationJoinRow>(
          yield* tryDb(() =>
            self.db.execute(sql`
              select
                n.id,
                n.kind,
                n.post_id,
                n.excerpt,
                n.read,
                n.created_at,
                u.id as actor_id,
                u.name as actor_name,
                u.handle as actor_handle,
                u.image as actor_avatar
              from notification n
              inner join "user" u on u.id = n.actor_user_id
              where n.recipient_user_id = ${userId}
              order by n.created_at desc
              limit 50
            `),
          ),
        );
        const total = rows.length;
        return yield* fromResult(mapNotificationsList(rows, total));
      }),
      { idempotent: true, timeoutMs: 5000 },
    );
  }

  markRead(userId: string, ids: string[]): Effect.Effect<void, NotificationsError> {
    const self = this;
    if (ids.length === 0) return Effect.void;
    return Effect.gen(function* () {
      yield* tryDb(() =>
        self.db.execute(sql`
          update notification
          set read = true
          where recipient_user_id = ${userId}
            and id in (${sql.join(
              ids.map((id) => sql`${id}`),
              sql`, `,
            )})
        `),
      );
    });
  }
}
