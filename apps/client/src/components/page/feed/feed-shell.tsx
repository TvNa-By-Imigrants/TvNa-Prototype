import { useContext, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  QueryClient,
  QueryClientContext,
  QueryClientProvider,
  useInfiniteQuery,
} from "@tanstack/react-query"
import { toast } from "sonner"
import type { Post } from "@repo/contracts"

import type { FeedPost } from "@/data"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { useLanguage } from "@/i18n"
import { normalizeHandle } from "@/types/profile"
import { ApiRequestError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { fetchPosts, togglePostLike } from "@/lib/posts-api"
import { cn } from "@/lib/utils"

import { sampleCommentsByPost, type FeedComment } from "./comments"
import {
  FeedPostCard,
  PostCommentsDialog,
} from "./posts"
import {
  AccountNotifications,
  LatestNews,
  SideActivity,
} from "./side-activity"

export type FeedShellProps = {
  posts?: FeedPost[]
  initialLikedPostIds?: string[]
  onLikeToggle?: (postId: string, nextLiked: boolean) => void
  onShare?: (post: FeedPost) => void
  onOpenAuthor?: (handle: string) => void
}

const PAGE_SIZE = 10

function toFeedPost(post: Post): FeedPost {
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

const tabTriggerClass =
  "relative inline-flex h-auto flex-none items-center justify-center rounded-none border-0 border-b-2 border-b-transparent border-t-0 border-x-0 px-3 py-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-active:border-0 data-active:border-b-2 data-active:border-b-primary data-active:border-t-0 data-active:border-x-0 data-active:text-primary data-active:font-semibold bg-transparent data-active:bg-transparent shadow-none after:hidden -mb-px"

function FeedShellContent({
  posts: controlledPosts,
  initialLikedPostIds = [],
  onLikeToggle,
  onShare,
  onOpenAuthor,
}: FeedShellProps) {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<string>("feed")
  const [activePostId, setActivePostId] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)
  const lastScrollY = useRef(0)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  // Infinite query for community feed posts when posts are not controlled
  const isControlled = controlledPosts !== undefined
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ["community-posts"],
    queryFn: ({ pageParam = 1 }) =>
      fetchPosts({ page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled: !isControlled,
  })

  // Flatten posts across pages
  const activePosts: FeedPost[] = useMemo(() => {
    if (isControlled) return controlledPosts ?? []
    return data?.pages.flatMap((page) => page.items.map(toFeedPost)) ?? []
  }, [controlledPosts, data, isControlled])

  const [likedIds, setLikedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>(initialLikedPostIds)
    for (const p of controlledPosts ?? []) {
      if (p.liked) initial.add(p.id)
    }
    return initial
  })

  // Synchronize remote liked status when posts load
  useEffect(() => {
    if (isControlled || !data?.pages) return
    setLikedIds((prev) => {
      const next = new Set(prev)
      for (const page of data.pages) {
        for (const p of page.items) {
          if (p.liked) next.add(p.id)
        }
      }
      return next
    })
  }, [data, isControlled])

  const [commentsByPost, setCommentsByPost] = useState<Record<string, FeedComment[]>>(
    () =>
      Object.fromEntries(
        Object.entries(sampleCommentsByPost).map(([postId, comments]) => [
          postId,
          [...comments],
        ]),
      ),
  )
  const [newCommentCounts, setNewCommentCounts] = useState<Record<string, number>>({})

  const activePost = activePosts.find((post) => post.id === activePostId) ?? null

  const handleOpenAuthor = (handle: string) => {
    if (onOpenAuthor) {
      onOpenAuthor(handle)
    } else {
      void navigate({
        to: "/profile/$handle",
        params: { handle: normalizeHandle(handle) },
      })
    }
  }

  // Header hide on scroll
  useEffect(() => {
    let ticking = false

    const onScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        const y = window.scrollY
        const direction = y - lastScrollY.current
        if (Math.abs(direction) > 4) {
          setHidden(direction > 0)
        }
        lastScrollY.current = y
        ticking = false
      })
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  // Infinite scroll observer for subsequent post batches
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasNextPage || isFetchingNextPage) return
    if (typeof IntersectionObserver === "undefined") return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchNextPage()
        }
      },
      { rootMargin: "200px", threshold: 0.1 },
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  // Liking and unliking with optimistic update and rollback on error
  const handleLikeToggle = async (postId: string, nextLiked: boolean) => {
    const wasLiked = likedIds.has(postId)

    // 1. Optimistic update
    setLikedIds((prev) => {
      const next = new Set(prev)
      if (nextLiked) next.add(postId)
      else next.delete(postId)
      return next
    })
    onLikeToggle?.(postId, nextLiked)

    // 2. API Request
    if (!isControlled) {
      try {
        const result = await togglePostLike(postId)
        setLikedIds((prev) => {
          const next = new Set(prev)
          if (result.liked) next.add(postId)
          else next.delete(postId)
          return next
        })
      } catch (err: unknown) {
        // 3. Roll back optimistic state on failure
        setLikedIds((prev) => {
          const next = new Set(prev)
          if (wasLiked) next.add(postId)
          else next.delete(postId)
          return next
        })
        onLikeToggle?.(postId, wasLiked)

        if (
          err instanceof ApiRequestError &&
          (err.statusCode === 401 || err.code === "UNAUTHORIZED")
        ) {
          openAuthDialog("login")
        } else {
          toast.error(t("feed.likeFailed"))
        }
      }
    }
  }

  const addComment = (postId: string, text: string) => {
    const comment: FeedComment = {
      id: `comment-${Date.now()}`,
      author: "Dara",
      avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371405/rca5e1q6dy4cqhwtzuhi.webp",
      timestamp: "now",
      text,
      textKm: text,
    }

    setCommentsByPost((current) => ({
      ...current,
      [postId]: [...(current[postId] ?? []), comment],
    }))
    setNewCommentCounts((current) => ({
      ...current,
      [postId]: (current[postId] ?? 0) + 1,
    }))
    toast.success(t("feed.commentPosted"))
  }

  const feedList = (
    <section aria-label={t("nav.feed")} className="flex min-w-0 flex-col gap-4">
      {isLoading && !isControlled ? (
        <div data-testid="feed-loading-skeleton" className="flex flex-col gap-4">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : (
        activePosts.map((post) => (
          <FeedPostCard
            key={post.id}
            post={post}
            liked={likedIds.has(post.id)}
            onLikeToggle={handleLikeToggle}
            commentCount={post.stats.comments + (newCommentCounts[post.id] ?? 0)}
            onOpenComments={() => setActivePostId(post.id)}
            onOpenAuthor={handleOpenAuthor}
            onShare={onShare}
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

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full gap-0"
      >
        <div
          className={cn(
            "sticky top-[var(--header-h,4rem)] z-30 mb-4 bg-background/95 backdrop-blur transition-transform duration-300",
            hidden && "-translate-y-full",
          )}
        >
          <div className="border-0 border-b border-border">
            <TabsList
              variant="line"
              className="flex h-auto w-full items-center justify-start gap-1 rounded-none border-0 bg-transparent p-0"
            >
              <TabsTrigger value="feed" className={tabTriggerClass}>
                {t("nav.feed")}
              </TabsTrigger>
              <TabsTrigger value="notifications" className={tabTriggerClass}>
                {t("feed.notificationsTitle")}
              </TabsTrigger>
              <TabsTrigger value="news" className={tabTriggerClass}>
                {t("feed.latestNews")}
              </TabsTrigger>
            </TabsList>
          </div>
        </div>

        <TabsContent value="feed" className="outline-none pt-2 sm:pt-4">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_240px] xl:gap-6">
            <SideActivity
              onOpenPost={(postId) => setActivePostId(postId)}
              onOpenAuthor={handleOpenAuthor}
              onSeeAll={() => setActiveTab("notifications")}
            />

            {feedList}

            <aside
              aria-hidden="true"
              className="hidden xl:sticky xl:top-[calc(var(--header-h,4rem)+1rem)] xl:block xl:min-h-40"
            />
          </div>
        </TabsContent>

        <TabsContent value="notifications" className="outline-none pt-4">
          <div className="mx-auto w-full max-w-2xl">
            <AccountNotifications
              onOpenPost={(postId) => setActivePostId(postId)}
              onOpenAuthor={handleOpenAuthor}
            />
          </div>
        </TabsContent>

        <TabsContent value="news" className="outline-none pt-4">
          <div className="mx-auto w-full max-w-2xl">
            <LatestNews onOpenPost={(postId) => setActivePostId(postId)} />
          </div>
        </TabsContent>
      </Tabs>

      <PostCommentsDialog
        post={activePost}
        comments={activePost ? commentsByPost[activePost.id] ?? [] : []}
        commentCount={activePost ? activePost.stats.comments + (newCommentCounts[activePost.id] ?? 0) : 0}
        open={activePost !== null}
        onOpenChange={(open) => !open && setActivePostId(null)}
        onSubmitComment={(post, text) => addComment(post.id, text)}
      />
    </div>
  )
}

function FeedShellFallback(props: FeedShellProps) {
  const [fallbackClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false },
        },
      }),
  )
  return (
    <QueryClientProvider client={fallbackClient}>
      <FeedShellContent {...props} />
    </QueryClientProvider>
  )
}

export function FeedShell(props: FeedShellProps) {
  const existingClient = useContext(QueryClientContext)

  if (!existingClient) {
    return <FeedShellFallback {...props} />
  }

  return <FeedShellContent {...props} />
}
