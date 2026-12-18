import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from '@tanstack/react-router';
import type { SessionUser } from '@repo/contracts';
import { apiRequest, AUTH_UNAUTHORIZED_EVENT } from './api';
import { openAuthDialog } from './auth-dialog';
import { isUnauthorizedError } from './is-unauthorized';

export type { SessionUser };

export interface PermissionsValue {
  user: SessionUser | null;
  permissions: readonly string[];
  isLoading: boolean;
  has: (permission: string) => boolean;
  /** Re-reads the session. Call after sign-in / sign-up so the header updates. */
  refresh: () => Promise<void>;
  /**
   * Drops the user without asking the server. Call on explicit sign-out, so a
   * failing or late `/api/me` cannot keep or restore them.
   */
  clear: () => void;
}

const PermissionsContext = createContext<PermissionsValue | null>(null);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Bumped by clear(); an answer to an earlier request is then ignored.
  const sessionRef = useRef(0);

  const clear = useCallback(() => {
    sessionRef.current += 1;
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    const session = sessionRef.current;
    setIsLoading(true);
    try {
      const data = await apiRequest<{ user: SessionUser }>('/api/me', {
        redirectOnUnauthorized: false,
      });
      if (session === sessionRef.current) setUser(data.user);
    } catch (error) {
      // Any other failure says nothing about the session, so keep the user.
      if (isUnauthorizedError(error)) setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const session = sessionRef.current;

    setIsLoading(true);

    apiRequest<{ user: SessionUser }>('/api/me', {
      redirectOnUnauthorized: false,
    })
      .then((data) => {
        if (active && session === sessionRef.current) setUser(data.user);
      })
      .catch((error: unknown) => {
        if (active && isUnauthorizedError(error)) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    // A dead session asks for the dialog instead of reloading into a page, so
    // the user keeps their place (and the trip stops held in memory).
    const onUnauthorized = () => {
      clear();
      openAuthDialog('login');
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized);
    };
  }, [clear]);

  const value = useMemo<PermissionsValue>(() => {
    const permissions = user?.permissions ?? [];
    return {
      user,
      permissions,
      isLoading,
      has: (permission: string) => permissions.includes(permission),
      refresh,
      clear,
    };
  }, [user, isLoading, refresh, clear]);

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions(): PermissionsValue {
  const value = useContext(PermissionsContext);
  if (!value) {
    throw new Error('usePermissions must be used within a PermissionsProvider');
  }
  return value;
}

/** Returns the permissions context, or null when no provider is mounted. */
export function useOptionalPermissions(): PermissionsValue | null {
  return useContext(PermissionsContext);
}
