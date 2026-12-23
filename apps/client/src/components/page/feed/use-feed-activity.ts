import { useMemo } from "react"

import { timeAgo } from "@/components/organisms/post-comments"
import { toFeedPost, type FeedPost } from "@/data"
import { useFollowingPosts, useNotifications } from "@/features/feed"

import type { NotificationItem } from "./side-activity"

/** The signed-in user's notifications and followed accounts' posts. */
export function useFeedActivity(userId: string | null) {
  // Notifications are personal: only fetch when signed in.
  const notificationsQuery = useNotifications(userId)

  // "Latest news" is posts from accounts the signed-in user follows.
  const followingPostsQuery = useFollowingPosts(userId)

  const followingPosts: FeedPost[] = useMemo(
    () => (followingPostsQuery.data?.items ?? []).map(toFeedPost),
    [followingPostsQuery.data],
  )

  const notificationItems: NotificationItem[] = useMemo(() => {
    return (notificationsQuery.data ?? []).map((notification) => ({
      id: notification.id,
      kind: notification.kind,
      name: notification.actor.name,
      handle: notification.actor.handle ?? undefined,
      actorId: notification.actor.id,
      avatar: notification.actor.avatar ?? "",
      timestamp: timeAgo(notification.createdAt),
      postId: notification.postId ?? undefined,
      excerpt: notification.excerpt ?? undefined,
    }))
  }, [notificationsQuery.data])

  return { followingPosts, notificationItems }
}
