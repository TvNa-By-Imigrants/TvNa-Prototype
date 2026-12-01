import 'reflect-metadata';
import { Effect } from 'effect';
import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { FastifyRequest } from 'fastify';
import { UsersProfileController } from '../../../../src/modules/users/users-profile.controller.ts';

function createController(user: { id: string } | null = { id: 'user-1' }) {
  const usersService = {
    findProfileById: vi.fn(),
    update: vi.fn(),
  };
  const controller = new UsersProfileController(usersService as never);
  const request = { user } as unknown as FastifyRequest & {
    user: { id: string } | null;
  };
  return { controller, usersService, request };
}

describe('UsersProfileController', () => {
  it('returns the requested public profile', async () => {
    const { controller, usersService } = createController();
    const profile = {
      id: 'user-2',
      name: 'Ada',
      firstName: 'Ada',
      lastName: 'Lovelace',
      image: null,
      bio: 'A profile bio',
      location: 'London',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    };
    usersService.findProfileById.mockReturnValue(Effect.succeed(profile));

    await expect(controller.getProfile('user-2')).resolves.toEqual({
      user: profile,
    });
    expect(usersService.findProfileById).toHaveBeenCalledWith('user-2');
    expect(
      Reflect.getMetadata('PUBLIC', UsersProfileController.prototype.getProfile),
    ).toBe(true);
  });

  it('updates only the authenticated user and returns no credentials', async () => {
    const { controller, usersService, request } = createController();
    usersService.update.mockReturnValue(
      Effect.succeed({
        id: 'user-1',
        name: 'Ada Lovelace',
        email: 'ada@example.test',
        role: 'user',
        banned: false,
        firstName: 'Ada',
        lastName: 'Lovelace',
        image: null,
        bio: 'A profile bio',
        location: 'London',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    );

    const result = await controller.updateMe(
      {
        name: 'Ada Lovelace',
        image: null,
        bio: 'A profile bio',
        location: 'London',
      },
      request,
    );

    expect(usersService.update).toHaveBeenCalledWith(
      'user-1',
      {
        name: 'Ada Lovelace',
        image: null,
        bio: 'A profile bio',
        location: 'London',
      },
      'user-1',
    );
    expect(result.user).toMatchObject({
      image: null,
      bio: 'A profile bio',
      location: 'London',
    });
    expect(result.user).not.toHaveProperty('email');
    expect(result.user).not.toHaveProperty('role');
    expect(result.user).not.toHaveProperty('banned');
  });

  it('rejects profile updates without an authenticated user', async () => {
    const { controller, usersService, request } = createController(null);

    await expect(
      controller.updateMe({ name: 'Ada' }, request),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(usersService.update).not.toHaveBeenCalled();
  });
});
