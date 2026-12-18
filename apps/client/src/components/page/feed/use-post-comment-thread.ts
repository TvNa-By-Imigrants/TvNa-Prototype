import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import type { SessionUser } from "@repo/contracts"

import {
  toFeedComment,
  type FeedComment,
} from "@/components/organisms/post-comments"
import type { FeedPost } from "@/data"
import { useCreateComment, usePostComments } from "@/features/feed"
import { useLanguage } from "@/i18n"
import { openAuthDialog } from "@/lib/auth-dialog"
import { isUnauthorizedError } from "@/lib/is-unauthorized"

/** Which post's comment dialog is open, plus loading and posting its comments. */
export function usePostCommentThread(user: SessionUser | null | undefined) {
  const { t } = useLanguage()
  const [activePostId, setActivePostId] = useState<string | null>(null)

  // Comments for the currently open post dialog.
  const activeCommentsQuery = usePostComments(activePostId)
  // Last errorUpdatedAt toasted per post.
  const reportedErrorAtByPostRef = useRef(new Map<string, number>())
  const {
    isError: commentsFailed,
    errorUpdatedAt: commentsFailedAt,
    isFetching: commentsFetching,
  } = activeCommentsQuery

  const addCommentMutation = useCreateComment({
    onSuccess: () => {
      toast.success(t("feed.commentPosted"))
    },
    onError: (err: unknown) => {
      if (isUnauthorizedError(err)) {
        openAuthDialog("login")
      } else {
        toast.error(t("feed.commentFailed"))
      }
    },
  })

  const comments: FeedComment[] = useMemo(
    () => (activeCommentsQuery.data ?? []).map(toFeedComment),
    [activeCommentsQuery.data],
  )

  // Report each failed comment load once. errorUpdatedAt changes per failed
  // fetch; while a refetch is running, the cached error is stale.
  useEffect(() => {
    if (activePostId === null || !commentsFailed || commentsFetching) return
    if (reportedErrorAtByPostRef.current.get(activePostId) === commentsFailedAt) {
      return
    }
    reportedErrorAtByPostRef.current.set(activePostId, commentsFailedAt)
    toast.error(t("feed.commentsLoadFailed"))
  }, [activePostId, commentsFailed, commentsFailedAt, commentsFetching, t])

  const submitComment = async (post: FeedPost, text: string) => {
    if (!user) {
      openAuthDialog("login")
      return false
    }
    try {
      await addCommentMutation.mutateAsync({ postId: post.id, text })
      return true
    } catch {
      // The mutation's onError has already reported the failure.
      return false
    }
  }

  return {
    activePostId,
    setActivePostId,
    comments,
    /** Undefined until the comments have loaded. */
    loadedCount: activeCommentsQuery.data?.length,
    submitComment,
  }
}
