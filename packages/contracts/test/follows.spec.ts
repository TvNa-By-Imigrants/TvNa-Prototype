import { describe, expect, it } from 'vitest';
import {
  followStatusSchema,
  followToggleResponseSchema,
} from '../src/index.ts';

describe('follows contract', () => {
  it('validates a follow status', () => {
    expect(followStatusSchema.safeParse({ following: true }).success).toBe(true);
    expect(followStatusSchema.safeParse({ following: false }).success).toBe(true);
    expect(followStatusSchema.safeParse({ following: 'yes' }).success).toBe(false);
  });

  it('validates a follow toggle response', () => {
    const result = followToggleResponseSchema.safeParse({
      following: true,
      followersCount: 12,
      followingCount: 4,
    });
    expect(result.success).toBe(true);
  });

  it('rejects negative follower counts', () => {
    const result = followToggleResponseSchema.safeParse({
      following: true,
      followersCount: -1,
      followingCount: 0,
    });
    expect(result.success).toBe(false);
  });
});
