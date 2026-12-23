/**
 * Query keys for the feed feature. Always reference these instead of writing
 * raw arrays so cache invalidation can't drift out of sync.
 *
 * Community posts and the home feed are scoped by viewer because the response
 * includes a viewer-specific `liked` flag; anonymous visitors share the fixed
 * guest sentinel below. Notifications and following posts are personal data,
 * so their keys include the signed-in user id.
 */

/**
 * Cache-only sentinel for anonymous feed viewers (community posts and the
 * home feed). Never an API id; never send it to an API or treat it as an
 * authenticated user.
 */
export const GUEST_FEED_VIEWER_ID = "e6280a0b-069a-4d0a-b25f-473507ed182d"

export const feedKeys = {
  /** Base prefix for invalidating every viewer-scoped community feed query. */
  communityPostsAll: ["community-posts"] as const,
  communityPosts: (userId: string | null) =>
    ["community-posts", userId ?? GUEST_FEED_VIEWER_ID] as const,
  /** Home "fresh picks" feed, viewer-scoped for the same liked-flag reason. */
  homeFeed: (userId: string | null) =>
    ["home-feed", userId ?? GUEST_FEED_VIEWER_ID] as const,
  postComments: (postId: string | null) => ["post-comments", postId] as const,
  notifications: (userId: string | null) => ["notifications", userId] as const,
  followingPosts: (userId: string | null) =>
    ["following-posts", userId] as const,
}
