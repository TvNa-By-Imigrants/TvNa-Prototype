import { FeedShell, type FeedShellProps } from "./feed-shell"

export type CommunityFeedProps = FeedShellProps

/**
 * CommunityFeed displays community posts matching the Tovna24 3-column feed
 * design specification, supporting optimistic like/unlike interactions,
 * Web Share API, and clipboard fallback with toast confirmation.
 */
export function CommunityFeed(props: CommunityFeedProps) {
  return <FeedShell {...props} />
}
