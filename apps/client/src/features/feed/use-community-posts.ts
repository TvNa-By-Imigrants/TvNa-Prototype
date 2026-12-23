import { useInfiniteQuery } from "@tanstack/react-query"

import { fetchPosts } from "@/lib/posts-api"
import { feedKeys } from "./keys"

const PAGE_SIZE = 10

export type UseCommunityPostsOptions = {
  /** Disable the query for controlled feed mode. */
  enabled: boolean
  /** Viewer id used to scope the cache; null for anonymous visitors. */
  userId: string | null
}

/**
 * The community feed's paginated posts query. Callers flatten and map the
 * returned pages with `toFeedPost`; the next page is available while
 * `lastPage.page < lastPage.totalPages`.
 */
export function useCommunityPosts({ enabled, userId }: UseCommunityPostsOptions) {
  return useInfiniteQuery({
    queryKey: feedKeys.communityPosts(userId),
    queryFn: ({ pageParam = 1 }) =>
      fetchPosts({ page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled,
  })
}
