import {
  authSessionResponseSchema,
  authTokenResponseSchema,
} from '@repo/contracts';
import { ApiRequestError, apiRequest } from './api';
import {
  clearAuthToken,
  getAuthToken,
  storeAuthToken,
} from './auth-token';

export type AuthOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly status: number | undefined }

async function authenticate(
  path: string,
  body: Record<string, unknown>,
  rememberMe: boolean,
): Promise<AuthOutcome> {
  try {
    const response = await apiRequest<unknown>(path, {
      method: 'POST',
      body,
      redirectOnUnauthorized: false,
    });
    const result = authTokenResponseSchema.safeParse(response);
    if (!result.success) {
      throw new Error('The server returned an invalid authentication response');
    }

    storeAuthToken(result.data.token, rememberMe);
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, status: error.statusCode };
    }
    throw error;
  }
}

export async function signIn(
  email: string,
  password: string,
  rememberMe = true,
): Promise<AuthOutcome> {
  return authenticate(
    '/api/v1/auth/login',
    { email, password },
    rememberMe,
  );
}

export async function signUp(
  name: string,
  email: string,
  password: string,
): Promise<AuthOutcome> {
  return authenticate(
    '/api/v1/auth/register',
    { name, email, password },
    true,
  );
}

export async function signOut(): Promise<void> {
  try {
    await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      redirectOnUnauthorized: false,
    });
  } catch (error) {
    if (!(error instanceof ApiRequestError && error.statusCode === 401)) {
      throw error;
    }
  } finally {
    clearAuthToken();
  }
}

export async function getSession() {
  if (!getAuthToken()) return { data: null };

  try {
    const response = await apiRequest<unknown>('/api/v1/auth/session', {
      redirectOnUnauthorized: false,
    });
    const result = authSessionResponseSchema.safeParse(response);
    if (!result.success) {
      throw new Error('The server returned an invalid session response');
    }

    return {
      data: {
        user: result.data.user,
        session: {
          token: result.data.token,
          expiresAt: result.data.expiresAt,
        },
      },
    };
  } catch (error) {
    if (error instanceof ApiRequestError && error.statusCode === 401) {
      clearAuthToken();
      return { data: null };
    }
    throw error;
  }
}
