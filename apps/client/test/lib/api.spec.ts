import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, AUTH_UNAUTHORIZED_EVENT } from '@/lib/api';
import { clearAuthToken, getAuthToken, storeAuthToken } from '@/lib/auth-token';

function mockResponse(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: status < 400,
      status,
      text: async () => (body === undefined ? '' : JSON.stringify(body)),
    }),
  );
}

function listenForUnauthorized() {
  const listener = vi.fn();
  window.addEventListener(AUTH_UNAUTHORIZED_EVENT, listener);
  return {
    listener,
    dispose: () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, listener),
  };
}

describe('apiRequest', () => {
  afterEach(() => {
    clearAuthToken();
    vi.unstubAllGlobals();
  });

  it('returns the response body on success', async () => {
    mockResponse({ ok: true });

    await expect(apiRequest('/api/health')).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );
  });

  it('sends JSON request bodies', async () => {
    mockResponse({ user: { id: 'u1' } }, 201);

    await apiRequest('/api/users', { method: 'POST', body: { name: 'Test' } });

    expect(fetch).toHaveBeenCalledWith(
      '/api/users',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Test' }),
      }),
    );
  });

  it('sends the stored session token as a bearer credential', async () => {
    storeAuthToken('session-token');
    mockResponse({ ok: true });

    await apiRequest('/api/me');

    const request = vi.mocked(fetch).mock.calls[0]?.[1];
    expect(new Headers(request?.headers).get('authorization')).toBe(
      'Bearer session-token',
    );
  });

  it('signals unauthorized failures so the session is dropped', async () => {
    storeAuthToken('expired-token');
    mockResponse(
      { statusCode: 401, code: 'SESSION_REVOKED', message: 'Revoked' },
      401,
    );
    const { listener, dispose } = listenForUnauthorized();

    await expect(apiRequest('/api/me')).rejects.toMatchObject({
      code: 'SESSION_REVOKED',
      statusCode: 401,
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getAuthToken()).toBeNull();
    dispose();
  });

  it('can suppress the global redirect for an expected unauthorized response', async () => {
    mockResponse(
      { statusCode: 401, code: 'UNAUTHORIZED', message: 'Unauthorized' },
      401,
    );
    const { listener, dispose } = listenForUnauthorized();

    await expect(
      apiRequest('/api/me', { redirectOnUnauthorized: false }),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(listener).not.toHaveBeenCalled();
    dispose();
  });

  it('does not sign out on a forbidden failure', async () => {
    mockResponse({ statusCode: 403, code: 'FORBIDDEN', message: 'Forbidden' }, 403);
    const { listener, dispose } = listenForUnauthorized();

    await expect(apiRequest('/api/users')).rejects.toMatchObject({
      code: 'FORBIDDEN',
      statusCode: 403,
    });
    expect(listener).not.toHaveBeenCalled();
    dispose();
  });

  it('preserves server field validation errors for inline display', async () => {
    mockResponse(
      {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        errors: [
          {
            path: 'items.0.endTime',
            message: 'End time must be after start time',
            code: 'custom',
          },
        ],
      },
      400,
    );

    await expect(apiRequest('/api/v1/plans', { method: 'POST' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      errors: [
        {
          path: 'items.0.endTime',
          message: 'End time must be after start time',
        },
      ],
    });
  });
});
