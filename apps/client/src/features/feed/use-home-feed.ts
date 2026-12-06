import { useQuery } from "@tanstack/react-query"

import { fetchPosts } from "@/lib/posts-api"
import { feedKeys } from "./keys"

/**
 * The home screen's "fresh picks" feed. Public and always enabled; scoped by
 * viewer because the response carries a viewer-specific `liked` flag. `null`
 * maps to the shared guest sentinel.
 */
export function useHomeFeed(userId: string | null) {
  return useQuery({
    queryKey: feedKeys.homeFeed(userId),
    queryFn: () => fetchPosts({ page: 1, limit: 4 }),
  })
}
