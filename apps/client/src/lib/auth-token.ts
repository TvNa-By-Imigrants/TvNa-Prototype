const AUTH_TOKEN_KEY = 'tvna-auth-token';

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    window.sessionStorage.getItem(AUTH_TOKEN_KEY) ??
    window.localStorage.getItem(AUTH_TOKEN_KEY)
  );
}

export function storeAuthToken(token: string, rememberMe = true): void {
  if (typeof window === 'undefined') {
    throw new Error('Authentication tokens can only be stored in a browser');
  }

  clearAuthToken();
  const storage = rememberMe ? window.localStorage : window.sessionStorage;
  storage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
}
