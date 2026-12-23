/**
 * Query keys for the profile feature. Public profile data is keyed by handle
 * because the server response is viewer-independent; viewer state such as
 * `owner` is derived by the caller, never cached under these keys.
 */
export const profileKeys = {
  byHandle: (handle: string) => ["user-profile", handle] as const,
}
