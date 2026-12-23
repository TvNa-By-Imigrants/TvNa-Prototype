import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api';
import { fetchUserProfile, updateCurrentUserProfile } from '@/lib/users-api';

vi.mock('@/lib/api', () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(apiRequest);
const profile = {
  id: 'user-1',
  name: 'Ada',
  firstName: 'Ada',
  lastName: 'Lovelace',
  image: 'https://cdn.example.test/ada.png',
  bio: null,
  location: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('users-api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches a user profile by encoded id and validates the payload', async () => {
    mockedApiRequest.mockResolvedValueOnce({ user: profile });

    await expect(fetchUserProfile('user /1')).resolves.toEqual(profile);
    expect(mockedApiRequest).toHaveBeenCalledWith(
      '/api/v1/users/user%20%2F1/profile',
      { redirectOnUnauthorized: false },
    );
  });

  it('updates the current user profile with supported fields', async () => {
    mockedApiRequest.mockResolvedValueOnce({ user: profile });

    await expect(
      updateCurrentUserProfile({
        name: 'Ada Lovelace',
        image: 'https://cdn.example.test/ada.png',
        bio: 'A profile bio',
        location: 'London',
      }),
    ).resolves.toEqual(profile);
    expect(mockedApiRequest).toHaveBeenCalledWith('/api/v1/users/me', {
      method: 'PUT',
      body: {
        name: 'Ada Lovelace',
        image: 'https://cdn.example.test/ada.png',
        bio: 'A profile bio',
        location: 'London',
      },
    });
  });

  it('sends the avatar receipt alongside the verified image URL', async () => {
    mockedApiRequest.mockResolvedValueOnce({ user: profile });

    await updateCurrentUserProfile({
      name: 'Ada',
      image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/avatar/u/a.png',
      imageUploadReceipt: 'receipt-1',
      bio: 'A profile bio',
      location: 'London',
    });

    expect(mockedApiRequest).toHaveBeenCalledWith('/api/v1/users/me', {
      method: 'PUT',
      body: expect.objectContaining({
        image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/avatar/u/a.png',
        imageUploadReceipt: 'receipt-1',
      }),
    });
  });

  it('sends null to remove an avatar', async () => {
    mockedApiRequest.mockResolvedValueOnce({
      user: { ...profile, image: null, bio: 'A profile bio', location: 'London' },
    });

    await expect(
      updateCurrentUserProfile({
        name: 'Ada',
        image: null,
        bio: 'A profile bio',
        location: 'London',
      }),
    ).resolves.toMatchObject({ image: null });
  });

  it('accepts timestamp strings with timezone offsets and variable precision', async () => {
    const timestamp = '2026-01-01T12:00:00.123456+07:00';
    mockedApiRequest.mockResolvedValueOnce({
      user: { ...profile, createdAt: timestamp },
    });

    await expect(fetchUserProfile('user-1')).resolves.toMatchObject({
      createdAt: timestamp,
    });
  });

  it('rejects profile payloads with non-string timestamps', async () => {
    mockedApiRequest.mockResolvedValueOnce({
      user: { ...profile, createdAt: 123 },
    });

    await expect(fetchUserProfile('user-1')).rejects.toThrow(
      'The server returned an unexpected user profile payload',
    );
  });
});
