import {
  notificationKindSchema,
  notificationSchema,
  notificationsListSchema,
  type Notification,
  type NotificationKind,
  type NotificationsList,
} from '@repo/contracts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import { domainError, type DomainError } from '../shared/errors.ts';
import { err, ok, type Result } from '../shared/result.ts';

export type NotificationJoinRow = {
  id: string;
  kind: string;
  post_id: string | null;
  excerpt: string | null;
  read: boolean | null;
  created_at: Date | string;
  actor_id: string;
  actor_name: string;
  actor_avatar: string | null;
  actor_handle: string | null;
};

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function mapNotificationRow(
  row: NotificationJoinRow,
): Result<Notification, DomainError> {
  const kindResult = notificationKindSchema.safeParse(row.kind);
  if (!kindResult.success) {
    return err(
      domainError(
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        `Invalid notification kind in database: ${row.kind}`,
        500,
      ),
    );
  }

  const candidate = {
    id: row.id,
    kind: kindResult.data as NotificationKind,
    actor: {
      id: row.actor_id,
      name: row.actor_name,
      handle: row.actor_handle ?? null,
      avatar: row.actor_avatar ?? null,
    },
    postId: row.post_id ?? null,
    excerpt: row.excerpt ?? null,
    read: Boolean(row.read),
    createdAt: toIso(row.created_at),
  };

  const parsed = notificationSchema.safeParse(candidate);
  if (!parsed.success) {
    return err(
      domainError(
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        `Invalid notification row in database: ${parsed.error.issues[0]?.message}`,
        500,
      ),
    );
  }

  return ok(parsed.data);
}

export function mapNotificationsList(
  rows: NotificationJoinRow[],
  total: number,
): Result<NotificationsList, DomainError> {
  const items: Notification[] = [];
  for (const row of rows) {
    const mapped = mapNotificationRow(row);
    if (!mapped.ok) return mapped;
    items.push(mapped.value);
  }

  const parsed = notificationsListSchema.safeParse({ items, total });
  if (!parsed.success) {
    return err(
      domainError(
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        'Invalid notifications list in database',
        500,
      ),
    );
  }

  return ok(parsed.data);
}
