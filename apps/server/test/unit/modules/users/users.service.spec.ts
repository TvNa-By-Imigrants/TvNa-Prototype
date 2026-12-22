import { Effect } from 'effect';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';
import { AppUsersService } from '../../../../src/modules/users/users.service.ts';
import {
  makeFakeDb,
  runEffect,
  runEffectResult,
} from '../../../support/effect-test.ts';

function createRevocation() {
  return {
    revoke: vi.fn(),
    revokeTokens: vi.fn(),
    isRevoked: vi.fn(),
  };
}

function createUploadsStub() {
  return { verifyForWrite: vi.fn() } as never;
}

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'u1',
    name: 'Ada',
    email: 'ada@b.test',
    role: 'user',
    banned: false,
    first_name: null,
    last_name: null,
    image: null,
    bio: null,
    location: null,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

async function failureOf<A, E>(
  effect: Effect.Effect<A, E, never>,
): Promise<E> {
  const result = await runEffectResult(effect);
  if (result._tag === 'Success') {
    throw new Error('Expected the effect to fail');
  }
  return result.failure;
}

let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
});

describe('AppUsersService.create', () => {
  it('inserts a user and credential account in a transaction', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [userRow()] })
      .mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(
      service.create(
        { email: 'Ada@B.test', password: 'Password1!', name: 'Ada' },
        'admin-1',
      ),
    );

    expect(result).toMatchObject({ id: 'u1', role: 'user' });
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('user.created'),
    );
  });

  it('maps unique violations to EMAIL_TAKEN', async () => {
    const db = makeFakeDb();
    db.execute.mockRejectedValueOnce({ code: '23505' });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(
      service.create({ email: 'a@b.test', password: 'Password1!', name: 'Ada' }),
    );

    expect(failure).toMatchObject({ code: 'EMAIL_TAKEN' });
  });

  it('maps wrapped unique violations (cause.code) to EMAIL_TAKEN', async () => {
    const db = makeFakeDb();
    db.execute.mockRejectedValueOnce({ cause: { code: '23505' } });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(
      service.create({ email: 'a@b.test', password: 'Password1!', name: 'Ada' }),
    );

    expect(failure).toMatchObject({ code: 'EMAIL_TAKEN' });
  });

  it('applies every optional field and an explicit role', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [userRow({ role: 'admin' })] })
      .mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(
      service.create(
        {
          email: 'Ada@B.test',
          password: 'Password1!',
          name: 'Ada',
          role: 'admin',
          firstName: 'Ada',
          lastName: 'Lovelace',
        },
        undefined,
      ),
    );

    expect(result.role).toBe('admin');
  });

  it('fails when the insert returns no rows', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(
      service.create({ email: 'a@b.test', password: 'Password1!', name: 'Ada' }),
    );

    expect(failure).toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
  });

  it('rejects unknown roles before touching the database', async () => {
    const db = makeFakeDb();
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(
      service.create({
        email: 'a@b.test',
        password: 'Password1!',
        name: 'Ada',
        role: 'ghost',
      }),
    );

    expect(failure).toMatchObject({ code: 'UNKNOWN_ROLE' });
    expect(db.execute).not.toHaveBeenCalled();
  });
});

describe('AppUsersService.findById', () => {
  it('returns the public user when found', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({ rows: [userRow()] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(service.findById('u1'));

    expect(result).toMatchObject({ id: 'u1' });
  });

  it('fails with USER_NOT_FOUND when missing', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.findById('nope'));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('AppUsersService.findProfileById', () => {
  it('selects and returns only non-credential profile fields', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({
      rows: [
        userRow({
          first_name: 'Ada',
          last_name: 'Lovelace',
          bio: 'Analytical engine enthusiast',
          location: 'London',
          password: 'credential-secret',
          access_token: 'token-secret',
        }),
      ],
    });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(service.findProfileById('u1'));
    const query = new PgDialect().sqlToQuery(
      (db.execute.mock.calls as unknown as [SQL][])[0]![0],
    );

    expect(result).toEqual({
      id: 'u1',
      name: 'Ada',
      handle: null,
      firstName: 'Ada',
      lastName: 'Lovelace',
      image: null,
      bio: 'Analytical engine enthusiast',
      location: 'London',
      followersCount: 0,
      followingCount: 0,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(result).not.toHaveProperty('email');
    expect(result).not.toHaveProperty('password');
    expect(query.sql).toContain(
      'select id, name, handle, first_name, last_name, image, bio, location, followers_count, following_count, created_at',
    );
    expect(query.sql).not.toContain('password');
    expect(query.sql).not.toContain('access_token');
  });

  it('fails with USER_NOT_FOUND when the profile does not exist', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.findProfileById('nope'));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('AppUsersService.list', () => {
  it('returns users and total', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [userRow()] })
      .mockResolvedValueOnce({ rows: [{ total: '1' }] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(service.list(10, 0));

    expect(result.total).toBe(1);
    expect(result.users).toHaveLength(1);
  });

  it('defaults total to 0 when the count row is missing', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(service.list());

    expect(result).toEqual({ users: [], total: 0 });
  });

  it('treats a result without a rows array as empty', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({});
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.findById('u1'));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('AppUsersService.update', () => {
  it('locks the row and updates fields', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({ rows: [userRow({ name: 'New' })] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(service.update('u1', { name: 'New' }, 'admin-1'));

    expect(result).toMatchObject({ name: 'New' });
  });

  it('fails with USER_NOT_FOUND when the row is missing', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.update('nope', { name: 'X' }));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });

  it('rejects empty updates', async () => {
    const db = makeFakeDb();
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.update('u1', {}));

    expect(failure).toMatchObject({ code: 'NO_DATA' });
  });

  it('updates every optional field', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({
        rows: [
          userRow({
            image: null,
            bio: 'A profile bio',
            location: 'Phnom Penh',
          }),
        ],
      });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(
      service.update('u1', {
        firstName: 'Ada',
        lastName: 'Lovelace',
        image: null,
        bio: 'A profile bio',
        location: 'Phnom Penh',
      }),
    );

    expect(result).toMatchObject({
      id: 'u1',
      image: null,
      bio: 'A profile bio',
      location: 'Phnom Penh',
    });
    const updateQuery = new PgDialect().sqlToQuery(
      (db.execute.mock.calls as unknown as [SQL][])[1]![0],
    );
    expect(updateQuery.sql).toContain('image =');
    expect(updateQuery.sql).toContain('bio =');
    expect(updateQuery.sql).toContain('location =');
    expect(updateQuery.params).toEqual(
      expect.arrayContaining([null, 'A profile bio', 'Phnom Penh']),
    );
  });

  it('fails with USER_NOT_FOUND when the update returns no row', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.update('u1', { name: 'X' }));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('AppUsersService.setRole', () => {
  it('rejects unknown roles', async () => {
    const db = makeFakeDb();
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.setRole('u1', 'ghost'));

    expect(failure).toMatchObject({ code: 'UNKNOWN_ROLE' });
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('updates and logs the role change', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({ rows: [{ token: 'tok' }] })
      .mockResolvedValueOnce({ rows: [userRow({ role: 'admin' })] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const result = await runEffect(service.setRole('u1', 'admin', 'admin-1'));

    expect(result).toMatchObject({ role: 'admin' });
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('user.role_changed'),
    );
  });

  it('fails with USER_NOT_FOUND when the target row is missing', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.setRole('nope', 'admin'));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });

  it('fails with USER_NOT_FOUND when the role update returns no row', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.setRole('u1', 'admin'));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('AppUsersService.deactivate', () => {
  it('bans the user and deletes their sessions', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({ rows: [{ token: 'tok-1' }, { token: 'tok-2' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const revocation = createRevocation();
    const service = new AppUsersService(db as never, revocation as never, createUploadsStub());

    await expect(runEffect(service.deactivate('u1', 'admin-1'))).resolves.toBeUndefined();

    expect(db.execute).toHaveBeenCalledTimes(4);
    expect(revocation.revokeTokens).toHaveBeenCalledWith(
      ['tok-1', 'tok-2'],
      expect.any(Number),
    );
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('user.deactivated'),
    );
  });

  it('fails with USER_NOT_FOUND when the user is missing', async () => {
    const db = makeFakeDb();
    db.execute.mockResolvedValueOnce({ rows: [] });
    const service = new AppUsersService(db as never, createRevocation() as never, createUploadsStub());

    const failure = await failureOf(service.deactivate('nope'));

    expect(failure).toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});


describe('AppUsersService.update avatar verification', () => {
  function createUploadsMock() {
    return {
      verifyForWrite: vi.fn(
        (
          _userId: string,
          _input: { secureUrl: string },
        ): Effect.Effect<{ secureUrl: string; publicId: string }, unknown> =>
          Effect.succeed({
            secureUrl:
              'https://res.cloudinary.com/demo/image/upload/v7/tvna/uploads/avatar/owner/verified.png',
            publicId: 'verified',
          }),
      ),
    };
  }

  it('verifies the avatar receipt and persists only the verified URL', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({ rows: [userRow({ image: 'https://res.cloudinary.com/demo/image/upload/v7/tvna/uploads/avatar/owner/verified.png' })] });
    const uploads = createUploadsMock();
    const service = new AppUsersService(
      db as never,
      createRevocation() as never,
      uploads as never,
    );

    const result = await runEffect(
      service.update('u1', {
        image: 'https://res.cloudinary.com/demo/image/upload/v7/tvna/uploads/avatar/owner/pending.png',
        imageUploadReceipt: 'receipt.signature',
      }),
    );

    expect(uploads.verifyForWrite).toHaveBeenCalledWith('u1', {
      purpose: 'avatar',
      secureUrl:
        'https://res.cloudinary.com/demo/image/upload/v7/tvna/uploads/avatar/owner/pending.png',
      uploadReceipt: 'receipt.signature',
    });
    expect(result.image).toContain('/verified.png');
    const updateQuery = new PgDialect().sqlToQuery(
      (db.execute.mock.calls as unknown as [SQL][])[1]![0],
    );
    expect(updateQuery.params).toContain(
      'https://res.cloudinary.com/demo/image/upload/v7/tvna/uploads/avatar/owner/verified.png',
    );
  });

  it('rejects avatar replacement without a receipt before writing', async () => {
    const db = makeFakeDb();
    const uploads = createUploadsMock();
    const service = new AppUsersService(
      db as never,
      createRevocation() as never,
      uploads as never,
    );

    const failure = await failureOf(
      service.update('u1', {
        image: 'https://res.cloudinary.com/demo/image/upload/v7/tvna/a.png',
      }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_RECEIPT_INVALID' });
    expect(uploads.verifyForWrite).not.toHaveBeenCalled();
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('rejects a receipt without an image before writing', async () => {
    const db = makeFakeDb();
    const uploads = createUploadsMock();
    const service = new AppUsersService(
      db as never,
      createRevocation() as never,
      uploads as never,
    );

    const failure = await failureOf(
      service.update('u1', { imageUploadReceipt: 'receipt.signature' }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_RECEIPT_INVALID' });
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('propagates upload verification failures without writing', async () => {
    const db = makeFakeDb();
    const uploads = createUploadsMock();
    uploads.verifyForWrite.mockReturnValueOnce(
      Effect.fail({ code: 'UPLOAD_INVALID_ASSET', message: 'bad', statusCode: 400 }),
    );
    const service = new AppUsersService(
      db as never,
      createRevocation() as never,
      uploads as never,
    );

    const failure = await failureOf(
      service.update('u1', {
        image: 'https://res.cloudinary.com/demo/image/upload/v7/tvna/a.png',
        imageUploadReceipt: 'receipt.signature',
      }),
    );

    expect(failure).toMatchObject({ code: 'UPLOAD_INVALID_ASSET' });
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('removes the avatar with null without consulting uploads', async () => {
    const db = makeFakeDb();
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
      .mockResolvedValueOnce({ rows: [userRow({ image: null })] });
    const uploads = createUploadsMock();
    const service = new AppUsersService(
      db as never,
      createRevocation() as never,
      uploads as never,
    );

    const result = await runEffect(service.update('u1', { image: null }));

    expect(result.image).toBeNull();
    expect(uploads.verifyForWrite).not.toHaveBeenCalled();
  });
});
