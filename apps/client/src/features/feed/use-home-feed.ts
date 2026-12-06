import { useQuery } from "@tanstack/react-query"

import { fetchPosts } from "@/lib/posts-api"
import { feedKeys } from "./keys"

export type UseHomeFeedOptions = {
  /** Disable the query until the session is resolved, so no guest fetch fires. */
  enabled?: boolean
}

/**
 * The home screen's "fresh picks" feed. Public, scoped by viewer because the
 * response carries a viewer-specific `liked` flag. `null` maps to the shared
 * guest sentinel. Pass `enabled: false` while a mounted permissions provider
 * is still loading to avoid a redundant guest fetch.
 */
export function useHomeFeed(
  userId: string | null,
  options: UseHomeFeedOptions = {},
) {
  return useQuery({
    queryKey: feedKeys.homeFeed(userId),
    queryFn: () => fetchPosts({ page: 1, limit: 4 }),
    enabled: options.enabled ?? true,
  })
}
