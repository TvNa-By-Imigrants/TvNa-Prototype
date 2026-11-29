import { describe, expect, it } from 'vitest';
import { computeFollowToggle } from '../../../../src/domain/follows/follows.ts';

describe('computeFollowToggle', () => {
  it('inverts a current following state', () => {
    expect(computeFollowToggle(false)).toEqual({ nextFollowing: true });
    expect(computeFollowToggle(true)).toEqual({ nextFollowing: false });
  });
});
