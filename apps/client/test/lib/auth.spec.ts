import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession, signIn, signOut, signUp } from '@/lib/auth';
import { clearAuthToken } from '@/lib/auth-token';

function mockResponse(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: status < 400,
      status,
      text: async () => JSON.stringify(body),
    }),
  );
}

const authResponse = {
  token: 'session-token',
  user: { id: 'u1', name: 'Ada', email: 'ada@example.com' },
};

describe('client auth API', () => {
  beforeEach(() => {
    clearAuthToken();
  });

  afterEach(() => {
    clearAuthToken();
    vi.unstubAllGlobals();
  });

  it('stores the login token according to Remember me', async () => {
    mockResponse(authResponse);

    await expect(
      signIn('ada@example.com', 'Password1!', false),
    ).resolves.toEqual({ ok: true });

    expect(sessionStorage.getItem('tvna-auth-token')).toBe('session-token');
    expect(localStorage.getItem('tvna-auth-token')).toBeNull();
  });

  it('registers through the versioned API and persists the session token', async () => {
    mockResponse(authResponse, 201);

    await expect(
      signUp('Ada', 'ada@example.com', 'Password1!'),
    ).resolves.toEqual({ ok: true });

    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Ada',
          email: 'ada@example.com',
          password: 'Password1!',
        }),
      }),
    );
    expect(localStorage.getItem('tvna-auth-token')).toBe('session-token');
  });

  it('verifies the stored session through the backend API', async () => {
    localStorage.setItem('tvna-auth-token', 'session-token');
    mockResponse({
      ...authResponse,
      expiresAt: '2030-01-01T00:00:00.000Z',
    });

    await expect(getSession()).resolves.toEqual({
      data: {
        user: authResponse.user,
        session: {
          token: 'session-token',
          expiresAt: '2030-01-01T00:00:00.000Z',
        },
      },
    });
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/auth/session',
      expect.any(Object),
    );
    const request = vi.mocked(fetch).mock.calls[0]?.[1];
    expect(new Headers(request?.headers).get('authorization')).toBe(
      'Bearer session-token',
    );
  });

  it('clears local and session tokens on logout', async () => {
    localStorage.setItem('tvna-auth-token', 'persistent-token');
    sessionStorage.setItem('tvna-auth-token', 'temporary-token');
    mockResponse({ success: true });

    await expect(signOut()).resolves.toBeUndefined();

    expect(localStorage.getItem('tvna-auth-token')).toBeNull();
    expect(sessionStorage.getItem('tvna-auth-token')).toBeNull();
  });
});
