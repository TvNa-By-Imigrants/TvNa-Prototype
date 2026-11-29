import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { MeController } from '../../../../src/modules/me/me.controller.ts';

const sessionUser = {
  id: 'u1',
  name: 'Ada',
  email: 'ada@b.test',
  role: 'user',
  banned: false,
  firstName: 'Ada',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createDb(handle: string | null = 'ada') {
  return {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: vi.fn(() => Promise.resolve([{ handle }])),
        })),
      })),
    })),
  };
}

function createController(user: unknown = sessionUser, handle: string | null = 'ada') {
  const authService = {
    api: {
      getSession: vi.fn(),
      updateUser: vi.fn(),
    },
  };
  const db = createDb(handle);
  const controller = new MeController(authService as never, db as never);
  const req = {
    headers: { cookie: 'session=abc' },
    user,
  } as unknown as FastifyRequest & { user: unknown };
  return { controller, authService, req, db };
}

describe('MeController.getMe', () => {
  it('returns the guard-attached profile with the handle from the database', async () => {
    const { controller, authService, req } = createController();

    const result = await controller.getMe(req as never);

    expect(result.user).toMatchObject({
      id: 'u1',
      role: 'user',
      firstName: 'Ada',
      handle: 'ada',
      permissions: ['pokemon:read'],
    });
    expect(result.user).not.toHaveProperty('banned');
    expect(authService.api.getSession).not.toHaveBeenCalled();
  });

  it('returns a null handle when the user has none', async () => {
    const { controller, req } = createController(sessionUser, null);

    const result = await controller.getMe(req as never);

    expect(result.user.handle).toBeNull();
  });

  it('throws 401 when there is no user on the request', async () => {
    const { controller, req } = createController(null);

    await expect(controller.getMe(req as never)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

describe('MeController.updateMe', () => {
  it('updates and returns the merged profile', async () => {
    const { controller, authService, req } = createController();

    const result = await controller.updateMe({ name: 'Ada Lovelace' }, req as never);

    expect(authService.api.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ body: { name: 'Ada Lovelace' } }),
    );
    expect(result.user.name).toBe('Ada Lovelace');
    expect(result.user.handle).toBe('ada');
    expect(JSON.stringify(result)).not.toContain('banned');
    expect(result.user).not.toHaveProperty('banned');
  });

  it('throws 401 when there is no user on the request', async () => {
    const { controller, req } = createController(null);

    await expect(controller.updateMe({ name: 'Ada' }, req as never)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
