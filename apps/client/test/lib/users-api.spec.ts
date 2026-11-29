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
    );
  });

  it('updates the current user profile with supported fields', async () => {
    mockedApiRequest.mockResolvedValueOnce({ user: profile });

    await expect(
      updateCurrentUserProfile({
        name: 'Ada Lovelace',
        image: 'https://cdn.example.test/ada.png',
      }),
    ).resolves.toEqual(profile);
    expect(mockedApiRequest).toHaveBeenCalledWith('/api/v1/users/me', {
      method: 'PUT',
      body: {
        name: 'Ada Lovelace',
        image: 'https://cdn.example.test/ada.png',
      },
    });
  });

  it('rejects malformed profile payloads', async () => {
    mockedApiRequest.mockResolvedValueOnce({
      user: { ...profile, createdAt: 'not-a-date' },
    });

    await expect(fetchUserProfile('user-1')).rejects.toThrow(
      'The server returned an unexpected user profile payload',
    );
  });
});
