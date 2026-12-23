import type { RefObject } from "react"

import { Skeleton } from "@/components/ui/skeleton"
import type { FeedPost } from "@/data"
import type { usePostLike } from "@/features/feed"
import { useLanguage } from "@/i18n"

import { FeedPostCard } from "./posts"

export function FeedList({
  posts,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  sentinelRef,
  like,
  onOpenComments,
  onOpenAuthor,
}: {
  posts: FeedPost[]
  isLoading: boolean
  isFetchingNextPage: boolean
  hasNextPage: boolean
  sentinelRef: RefObject<HTMLDivElement | null>
  like: ReturnType<typeof usePostLike>
  onOpenComments: (postId: string) => void
  onOpenAuthor: (handle: string) => void
}) {
  const { t } = useLanguage()

  return (
    <section aria-label={t("nav.feed")} className="flex min-w-0 flex-col gap-4">
      {isLoading ? (
        <div data-testid="feed-loading-skeleton" className="flex flex-col gap-4">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : (
        posts.map((post) => (
          <FeedPostCard
            key={post.id}
            post={post}
            liked={like.liked(post.id, Boolean(post.liked))}
            likesCount={like.likesCount(
              post.id,
              Boolean(post.liked),
              post.stats.likes,
            )}
            onLikeToggle={() => like.toggle(post.id, Boolean(post.liked))}
            commentCount={post.stats.comments}
            onOpenComments={() => onOpenComments(post.id)}
            onOpenAuthor={onOpenAuthor}
          />
        ))
      )}

      {isFetchingNextPage ? (
        <div data-testid="feed-loading-more" className="flex flex-col gap-4">
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      ) : null}

      {hasNextPage ? (
        <div
          ref={sentinelRef}
          data-testid="feed-sentinel"
          aria-hidden="true"
          className="h-4 w-full"
        />
      ) : null}
    </section>
  )
}
