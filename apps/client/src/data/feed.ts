import type { Post } from "@repo/contracts"

export type FeedAuthor = {
  id?: string
  name: string
  handle?: string
  avatar?: string
  verified?: boolean
}

export type FeedStats = {
  likes: number
  comments: number
  views: number
  shares?: number
}

export type FeedPost = {
  id: string
  userId?: string
  image: string
  photos?: string[]
  title: string
  description: string
  location?: string
  locationUrl?: string
  timestamp?: string
  createdAt?: string
  updatedAt?: string
  tags?: string[]
  author: FeedAuthor
  stats: FeedStats
  liked?: boolean
}

/** Maps the shared Post contract onto the client FeedPost shape. */
export function toFeedPost(post: Post): FeedPost {
  return {
    id: post.id,
    userId: post.userId,
    title: post.title,
    description: post.description,
    image: post.image,
    photos: post.photos,
    location: post.location ?? undefined,
    locationUrl: post.locationUrl ?? undefined,
    tags: post.tags,
    stats: post.stats,
    author: {
      id: post.author.id,
      name: post.author.name,
      handle: post.author.handle ?? undefined,
      avatar: post.author.avatar ?? undefined,
      verified: post.author.verified,
    },
    liked: post.liked,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  }
}
