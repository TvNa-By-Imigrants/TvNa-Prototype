import { describe, expect, it, vi } from 'vitest';
import { FollowsService } from '../../../../src/modules/follows/follows.service.ts';
import { runEffect, runEffectResult } from '../../../support/effect-test.ts';

function createDb(executeResults: unknown[]) {
  const execute = vi.fn(async () => executeResults.shift() ?? { rows: [] });
  const tx = { execute };
  const db = {
    execute,
    transaction: vi.fn(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
  };
  return { db, execute };
}

describe('FollowsService.status', () => {
  it('returns following false when there is no requesting user', async () => {
    const { db } = createDb([]);
    const service = new FollowsService(db as never);

    const result = await runEffect(service.status('target-1'));

    expect(result).toEqual({ following: false });
  });

  it('returns following true when a follow row exists', async () => {
    const { db } = createDb([{ rows: [{ follower_id: 'user-1' }] }]);
    const service = new FollowsService(db as never);

    const result = await runEffect(service.status('target-1', 'user-1'));

    expect(result).toEqual({ following: true });
  });
});

describe('FollowsService.toggle', () => {
  it('rejects following yourself', async () => {
    const { db } = createDb([]);
    const service = new FollowsService(db as never);

    const result = await runEffectResult(service.toggle('user-1', 'user-1'));

    expect(result).toMatchObject({
      _tag: 'Failure',
      failure: { code: 'VALIDATION_ERROR', statusCode: 400 },
    });
  });

  it('follows a user, emits a notification, and returns updated counts', async () => {
    const { db, execute } = createDb([
      { rows: [{ id: 'target-1', followers_count: 5 }] }, // lock target
      { rows: [] }, // existing follow (none)
      { rows: [] }, // insert follow
      { rows: [] }, // update target followers +1
      { rows: [] }, // update actor following +1
      { rows: [] }, // insert follow notification
      { rows: [{ followers_count: 6, following_count: 3 }] }, // read counts
    ]);
    const service = new FollowsService(db as never);

    const result = await runEffect(service.toggle('user-1', 'target-1'));

    expect(result).toEqual({ following: true, followersCount: 6, followingCount: 3 });
    expect(execute).toHaveBeenCalledTimes(7);
  });

  it('unfollows a user without emitting a notification', async () => {
    const { db, execute } = createDb([
      { rows: [{ id: 'target-1', followers_count: 6 }] }, // lock target
      { rows: [{ follower_id: 'user-1' }] }, // existing follow (exists)
      { rows: [] }, // delete follow
      { rows: [] }, // update target followers -1
      { rows: [] }, // update actor following -1
      { rows: [{ followers_count: 5, following_count: 3 }] }, // read counts
    ]);
    const service = new FollowsService(db as never);

    const result = await runEffect(service.toggle('user-1', 'target-1'));

    expect(result).toEqual({ following: false, followersCount: 5, followingCount: 3 });
    expect(execute).toHaveBeenCalledTimes(6);
  });
});
