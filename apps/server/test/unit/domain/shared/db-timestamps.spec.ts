import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mapCommentRow } from '../../../../src/domain/comments/comments.ts';
import { mapNotificationRow } from '../../../../src/domain/notifications/notifications.ts';
import { mapPlanRows } from '../../../../src/domain/plans/plans.ts';
import { mapPostRow } from '../../../../src/domain/posts/posts.ts';

// Raw `db.execute` returns `timestamp` columns as zone-less UTC strings. Run in
// a non-UTC zone so parsing them as local time is visible on any machine.
const originalTz = process.env.TZ;

beforeAll(() => {
  process.env.TZ = 'Asia/Phnom_Penh';
});

afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

const raw = '2026-12-18 09:15:13.808';
const iso = '2026-12-18T09:15:13.808Z';

function valueOf<T>(result: { ok: true; value: T } | { ok: false }): T {
  if (!result.ok) throw new Error('Expected the row to map');
  return result.value;
}

describe('row mappers read zone-less database timestamps as UTC', () => {
  it('runs in UTC+7', () => {
    expect(new Date(2026, 11, 18).getTimezoneOffset()).toBe(-420);
  });

  it('maps comment createdAt', () => {
    const comment = valueOf(
      mapCommentRow({
        id: 'c1',
        post_id: 'p1',
        text: 'Hi',
        created_at: raw,
        author_id: 'u1',
        author_name: 'Ada',
        author_avatar: null,
      }),
    );

    expect(comment.createdAt).toBe(iso);
  });

  it('maps post createdAt and updatedAt', () => {
    const post = valueOf(
      mapPostRow({
        id: 'p1',
        user_id: 'u1',
        title: 'Title',
        description: 'Body',
        image: '',
        photos: [],
        location: null,
        location_url: null,
        tags: [],
        likes_count: 0,
        comments_count: 0,
        views_count: 0,
        shares_count: 0,
        created_at: raw,
        updated_at: raw,
        author_id: 'u1',
        author_name: 'Ada',
        author_handle: null,
        author_image: null,
        author_role: 'user',
      }),
    );

    expect(post).toMatchObject({ createdAt: iso, updatedAt: iso });
  });

  it('maps notification createdAt', () => {
    const notification = valueOf(
      mapNotificationRow({
        id: 'n1',
        kind: 'follow',
        post_id: null,
        excerpt: null,
        read: false,
        created_at: raw,
        actor_id: 'u1',
        actor_name: 'Ada',
        actor_avatar: null,
        actor_handle: null,
      }),
    );

    expect(notification.createdAt).toBe(iso);
  });

  it('maps plan createdAt and updatedAt', () => {
    const plans = valueOf(
      mapPlanRows([
        {
          plan_id: 'plan-1',
          plan_title: 'Day',
          plan_created_at: raw,
          plan_updated_at: raw,
          item_id: null,
          place_id: null,
          position: null,
          start_time: null,
          end_time: null,
          notes: null,
          tags: null,
          place_name: null,
          place_name_km: null,
          place_area: null,
          place_image: null,
          place_lat: null,
          place_google_maps_url: null,
          place_lng: null,
        },
      ]),
    );

    expect(plans[0]).toMatchObject({ createdAt: iso, updatedAt: iso });
  });
});
