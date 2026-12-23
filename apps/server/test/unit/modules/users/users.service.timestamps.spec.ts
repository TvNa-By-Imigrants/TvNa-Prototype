import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppUsersService } from '../../../../src/modules/users/users.service.ts';
import { makeFakeDb, runEffect } from '../../../support/effect-test.ts';

const originalTz = process.env.TZ;

beforeAll(() => {
  process.env.TZ = 'Asia/Phnom_Penh';
});

afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

const row = {
  id: 'u1',
  name: 'Ada',
  handle: 'ada',
  email: 'ada@b.test',
  role: 'user',
  banned: false,
  first_name: null,
  last_name: null,
  image: null,
  bio: null,
  location: null,
  followers_count: 0,
  following_count: 0,
  created_at: '2026-12-18 09:15:13.808',
};
const createdAt = new Date('2026-12-18T09:15:13.808Z');

function serviceReturning(...results: unknown[]) {
  const db = makeFakeDb();
  for (const rows of results) db.execute.mockResolvedValueOnce({ rows });
  return new AppUsersService(db as never, {} as never, {} as never);
}

describe('AppUsersService reads zone-less created_at as UTC', () => {
  it('in findById', async () => {
    const user = await runEffect(serviceReturning([row]).findById('u1'));

    expect(user.createdAt).toEqual(createdAt);
  });

  it('in findProfileById', async () => {
    const user = await runEffect(serviceReturning([row]).findProfileById('u1'));

    expect(user.createdAt).toEqual(createdAt);
  });

  it('in list', async () => {
    const result = await runEffect(
      serviceReturning([row], [{ total: 1 }]).list(),
    );

    expect(result.users[0]?.createdAt).toEqual(createdAt);
  });
});
