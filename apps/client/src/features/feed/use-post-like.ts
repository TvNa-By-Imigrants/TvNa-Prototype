import { toast } from "sonner"

import { useLanguage } from "@/i18n"
import { openAuthDialog } from "@/lib/auth-dialog"
import { isUnauthorizedError } from "@/lib/is-unauthorized"
import { useOptionalPermissions } from "@/lib/permissions"
import { togglePostLike } from "@/lib/posts-api"

import {
  finishLike,
  getLikeOverride,
  likeKey,
  setLikeOverride,
  startLike,
  useLikeOverrides,
} from "./like-store"

/**
 * Single like path for the feed. Reads the current viewer's optimistic like
 * overrides from the shared store and performs the server toggle with optimistic
 * update, server reconciliation, rollback, a double-tap guard, and the shared
 * failure policy (401 opens the login dialog; any other error shows
 * feed.likeFailed).
 *
 * The toggle uses the raw `togglePostLike` promise rather than a React Query
 * mutation so callers can use it without a mounted QueryClientProvider
 * (FeedCard renders on home/profile outside the feed's query client).
 */
export function usePostLike() {
  const { t } = useLanguage()
  const permissions = useOptionalPermissions()
  const viewerId = permissions?.user?.id ?? null
  const overrides = useLikeOverrides()

  /** Displayed liked value = the current viewer's override or the server value. */
  const liked = (postId: string, serverLiked: boolean): boolean =>
    overrides[likeKey(viewerId, postId)]?.liked ?? serverLiked

  /** Displayed count = the override's server count, else the derived count. */
  const likesCount = (
    postId: string,
    serverLiked: boolean,
    serverLikes: number,
  ): number => {
    const confirmed = overrides[likeKey(viewerId, postId)]?.likesCount
    if (confirmed !== undefined) return confirmed
    const likedValue = liked(postId, serverLiked)
    return Math.max(0, serverLikes - (serverLiked ? 1 : 0) + (likedValue ? 1 : 0))
  }

  const toggle = (postId: string, serverLiked: boolean) => {
    const key = likeKey(viewerId, postId)
    // Double-tap guard: ignore a new toggle while one is in flight.
    if (!startLike(key)) return

    const prevOverride = getLikeOverride(key)
    setLikeOverride(key, { liked: !(prevOverride?.liked ?? serverLiked) })

    void togglePostLike(postId)
      .then((result) => {
        finishLike(key)
        // The key carries the viewer, so a late result only reaches its owner.
        setLikeOverride(key, {
          liked: result.liked,
          likesCount: result.likesCount,
        })
      })
      .catch((err: unknown) => {
        finishLike(key)
        setLikeOverride(key, prevOverride)
        if (isUnauthorizedError(err)) {
          openAuthDialog("login")
        } else {
          toast.error(t("feed.likeFailed"))
        }
      })
  }

  return { liked, likesCount, toggle }
}
