import { useQuery } from "@tanstack/react-query"

import { fetchComments } from "@/lib/comments-api"
import { feedKeys } from "./keys"

/**
 * Comments for the currently open post. Pass `null` to keep the query
 * disabled and issue no request.
 */
export function usePostComments(postId: string | null) {
  return useQuery({
    queryKey: feedKeys.postComments(postId),
    queryFn: () => {
      // The query is disabled while postId is null; this guard keeps the
      // type narrow without an `as string` cast at the call site.
      if (postId === null) {
        return Promise.resolve([])
      }
      return fetchComments(postId)
    },
    enabled: postId !== null,
  })
}
