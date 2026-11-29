import { describe, expect, it } from 'vitest';
import {
  UpdateAuthUserSchema,
  UpdateUserSchema,
} from '../../../../src/modules/users/users.schemas.ts';

describe('UpdateUserSchema', () => {
  it('accepts explicit avatar removal and profile bio/location updates', () => {
    expect(
      UpdateUserSchema.safeParse({
        image: null,
        bio: 'A profile bio',
        location: 'Phnom Penh',
      }).success,
    ).toBe(true);
  });

  it('rejects bios longer than 160 characters', () => {
    expect(
      UpdateUserSchema.safeParse({ bio: 'x'.repeat(161) }).success,
    ).toBe(false);
  });

  it('keeps bio and location out of the Better Auth profile update payload', () => {
    expect(UpdateAuthUserSchema.safeParse({ bio: 'A profile bio' }).success).toBe(
      false,
    );
  });
});
