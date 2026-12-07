import { useQuery } from "@tanstack/react-query"

import { fetchUserProfile } from "@/lib/users-api"
import { profileKeys } from "./keys"

/**
 * Public profile data for a handle. The cached result is raw server data only;
 * viewer-dependent fields such as `owner` are derived by the caller. No retries
 * preserve the previous single-attempt behavior of the direct fetch.
 */
export function useUserProfile(handle: string) {
  return useQuery({
    queryKey: profileKeys.byHandle(handle),
    queryFn: () => fetchUserProfile(handle),
    retry: false,
    // Always fetch on mount so a profile edited elsewhere is not served stale;
    // the page skips data cached before this mount via isFetchedAfterMount.
    refetchOnMount: "always",
  })
}
