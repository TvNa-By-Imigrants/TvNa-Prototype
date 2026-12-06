import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { Comment } from "@repo/contracts"

import { createComment } from "@/lib/comments-api"
import { feedKeys } from "./keys"

export type UseCreateCommentCallbacks = {
  onSuccess?: (comment: Comment) => void
  onError?: (error: unknown) => void
}

export type CreateCommentVariables = {
  postId: string
  text: string
}

/**
 * Adds a comment to a post. On success it invalidates the *submitted* post's
 * comments key and the community prefix (comment counts derive from posts),
 * then invokes the caller's success callback. The invalidations keep the
 * existing fire-and-forget timing.
 */
export function useCreateComment(callbacks: UseCreateCommentCallbacks = {}) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ postId, text }: CreateCommentVariables) =>
      createComment(postId, text),
    onSuccess: (comment, { postId }) => {
      callbacks.onSuccess?.(comment)
      void queryClient.invalidateQueries({
        queryKey: feedKeys.postComments(postId),
      })
      void queryClient.invalidateQueries({
        queryKey: feedKeys.communityPostsAll,
      })
    },
    onError: (error) => {
      callbacks.onError?.(error)
    },
  })
}
