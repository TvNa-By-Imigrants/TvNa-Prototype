import { useQuery } from "@tanstack/react-query"

import { fetchFollowingPosts } from "@/lib/posts-api"
import { feedKeys } from "./keys"

/**
 * Posts from accounts a signed-in user follows. Pass `null` to keep the query
 * disabled and issue no request.
 */
export function useFollowingPosts(userId: string | null) {
  return useQuery({
    queryKey: feedKeys.followingPosts(userId),
    queryFn: () => fetchFollowingPosts({ page: 1, limit: 20 }),
    enabled: userId !== null,
  })
}
