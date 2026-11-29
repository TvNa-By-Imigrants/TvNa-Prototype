import type { Comment } from "@repo/contracts"

export type FeedComment = {
  id: string
  author: string
  avatar?: string
  timestamp: string
  text: string
  textKm?: string
}

export function timeAgo(value: string): string {
  const then = new Date(value).getTime()
  if (Number.isNaN(then)) return ""
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000))
  if (seconds < 60) return "Just now"
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

/** Maps a shared Comment contract onto the client FeedComment shape. */
export function toFeedComment(comment: Comment): FeedComment {
  return {
    id: comment.id,
    author: comment.author.name,
    avatar: comment.author.avatar ?? undefined,
    timestamp: timeAgo(comment.createdAt),
    text: comment.text,
    textKm: comment.text,
  }
}
