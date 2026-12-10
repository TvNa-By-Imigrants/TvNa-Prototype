import { useRef, useState } from "react"
import { toast } from "sonner"

import { useLanguage } from "@/i18n"
import { ApiRequestError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { useOptionalPermissions } from "@/lib/permissions"
import { togglePostLike } from "@/lib/posts-api"

/**
 * A viewer-scoped optimistic like override. Overrides record the viewer id
 * that created them; a viewer switch therefore never shows a previous viewer's
 * liked state, even when the FeedShell/FeedCard stays mounted.
 */
type LikeOverride = {
  viewerId: string | null
  liked: boolean
  /** Server-confirmed count. Absent while a toggle is still optimistic. */
  likesCount?: number
}

export type UsePostLikeOptions = {
  /** True in controlled mode: toggles update local state only (no API call). */
  controlled?: boolean
  /** Initial liked post ids (controlled-mode seed, e.g. initialLikedPostIds). */
  initialLikedIds?: string[]
  /** Invoked with (postId, nextLiked) on every optimistic update. */
  onToggle?: (postId: string, nextLiked: boolean) => void
}

/**
 * Single like path for the feed. Holds the current viewer's optimistic like
 * overrides and performs the server toggle with optimistic update, server
 * reconciliation, rollback, a double-tap guard, and the shared failure policy
 * (401 opens the login dialog; any other error shows feed.likeFailed).
 *
 * The toggle uses the raw `togglePostLike` promise rather than a React Query
 * mutation so callers can use it without a mounted QueryClientProvider
 * (FeedCard renders on home/profile outside the feed's query client).
 */
export function usePostLike(options: UsePostLikeOptions = {}) {
  const { t } = useLanguage()
  const permissions = useOptionalPermissions()
  const viewerId = permissions?.user?.id ?? null
  const viewerIdRef = useRef(viewerId)
  viewerIdRef.current = viewerId

  const [overrides, setOverrides] = useState<Record<string, LikeOverride>>(
    () => {
      const seeded: Record<string, LikeOverride> = {}
      for (const id of options.initialLikedIds ?? []) {
        seeded[id] = { viewerId: null, liked: true }
      }
      return seeded
    },
  )
  // In-flight post ids. A ref (not state) so two synchronous toggles see the
  // guard immediately, without waiting for a re-render between them.
  const pendingRef = useRef<Set<string>>(new Set())

  /** Displayed liked value = the current viewer's override or the server value. */
  const liked = (postId: string, serverLiked: boolean): boolean => {
    const override = overrides[postId]
    return override !== undefined && override.viewerId === viewerId
      ? override.liked
      : serverLiked
  }

  /** Displayed count = the override's server count, else the derived count. */
  const likesCount = (
    postId: string,
    serverLiked: boolean,
    serverLikes: number,
  ): number => {
    const override = overrides[postId]
    if (
      override !== undefined &&
      override.viewerId === viewerId &&
      override.likesCount !== undefined
    ) {
      return override.likesCount
    }
    const likedValue = liked(postId, serverLiked)
    return Math.max(0, serverLikes - (serverLiked ? 1 : 0) + (likedValue ? 1 : 0))
  }

  const toggle = (postId: string, serverLiked: boolean) => {
    // Double-tap guard: ignore a new toggle while one is in flight.
    if (pendingRef.current.has(postId)) return

    const capturedViewerId = viewerId
    const nextLiked = !liked(postId, serverLiked)
    const prevOverride = overrides[postId]

    // Optimistic update for the capturing viewer.
    setOverrides((prev) => ({
      ...prev,
      [postId]: { viewerId: capturedViewerId, liked: nextLiked },
    }))
    options.onToggle?.(postId, nextLiked)

    if (options.controlled) return

    pendingRef.current.add(postId)

    void togglePostLike(postId)
      .then((result) => {
        pendingRef.current.delete(postId)
        // Discard a stale result from a viewer who is no longer current.
        if (viewerIdRef.current === capturedViewerId) {
          setOverrides((prev) => ({
            ...prev,
            [postId]: {
              viewerId: capturedViewerId,
              liked: result.liked,
              likesCount: result.likesCount,
            },
          }))
        }
      })
      .catch((err: unknown) => {
        pendingRef.current.delete(postId)
        // Restore the pre-click override (or remove it), regardless of viewer,
        // so the capturing viewer's stale optimistic state is cleared.
        setOverrides((prev) => {
          const next = { ...prev }
          if (prevOverride) {
            next[postId] = prevOverride
          } else {
            delete next[postId]
          }
          return next
        })
        if (
          err instanceof ApiRequestError &&
          (err.statusCode === 401 || err.code === "UNAUTHORIZED")
        ) {
          openAuthDialog("login")
        } else {
          toast.error(t("feed.likeFailed"))
        }
      })
  }

  return { liked, likesCount, toggle }
}
