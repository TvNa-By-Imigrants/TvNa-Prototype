import { describe, expect, it } from 'vitest';
import {
  mapNotificationRow,
  mapNotificationsList,
  type NotificationJoinRow,
} from '../../../../src/domain/notifications/notifications.ts';

const notificationDate = new Date('2026-01-01T00:00:00.000Z');

function createRow(overrides: Partial<NotificationJoinRow> = {}): NotificationJoinRow {
  return {
    id: 'notification-1',
    kind: 'like',
    post_id: 'post-1',
    excerpt: null,
    read: false,
    created_at: notificationDate,
    actor_id: 'user-sophea',
    actor_name: 'Sophea',
    actor_avatar: null,
    actor_handle: 'sophea',
    ...overrides,
  };
}

describe('mapNotificationRow', () => {
  it('maps a joined notification row to the Notification contract model', () => {
    const result = mapNotificationRow(createRow());

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value).toEqual({
      id: 'notification-1',
      kind: 'like',
      actor: { id: 'user-sophea', name: 'Sophea', handle: 'sophea', avatar: null },
      postId: 'post-1',
      excerpt: null,
      read: false,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('rejects an unknown notification kind', () => {
    const result = mapNotificationRow(createRow({ kind: 'poke' }));

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('INTERNAL_SERVER_ERROR');
  });
});

describe('mapNotificationsList', () => {
  it('maps a list of rows and the total count', () => {
    const result = mapNotificationsList([createRow()], 1);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.total).toBe(1);
    expect(result.value.items).toHaveLength(1);
    expect(result.value.items[0]).toMatchObject({ id: 'notification-1', kind: 'like' });
  });
});
