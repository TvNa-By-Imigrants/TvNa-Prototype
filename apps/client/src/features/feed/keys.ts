/**
 * Query keys for the feed feature. Always reference these instead of writing
 * raw arrays so cache invalidation can't drift out of sync.
 *
 * Community posts are scoped by viewer because the response includes a
 * viewer-specific `liked` flag; anonymous visitors share the fixed guest
 * sentinel below. Notifications and following posts are personal data, so
 * their keys include the signed-in user id.
 */

/** Cache-only sentinel for anonymous community-feed viewers. Never an API id. */
const GUEST = "e6280a0b-069a-4d0a-b25f-473507ed182d"

export const feedKeys = {
  /** Base prefix for invalidating every viewer-scoped community feed query. */
  communityPostsAll: ["community-posts"] as const,
  communityPosts: (userId: string | null) =>
    ["community-posts", userId ?? GUEST] as const,
  postComments: (postId: string | null) => ["post-comments", postId] as const,
  notifications: (userId: string | null) => ["notifications", userId] as const,
  followingPosts: (userId: string | null) =>
    ["following-posts", userId] as const,
}
