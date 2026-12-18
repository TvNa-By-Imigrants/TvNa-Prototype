import { useContext, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  QueryClient,
  QueryClientContext,
  QueryClientProvider,
} from "@tanstack/react-query"
import { toast } from "sonner"

import { toFeedPost, type FeedPost } from "@/data"
import {
  useCommunityPosts,
  useCreateComment,
  useFollowingPosts,
  useNotifications,
  usePostComments,
  usePostLike,
} from "@/features/feed"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { useLanguage } from "@/i18n"
import { normalizeHandle } from "@/types/profile"
import { openAuthDialog } from "@/lib/auth-dialog"
import { isUnauthorizedError } from "@/lib/is-unauthorized"
import { useOptionalPermissions } from "@/lib/permissions"
import { cn } from "@/lib/utils"

import {
  FeedPostCard,
  PostCommentsDialog,
} from "./posts"
import { toFeedComment, timeAgo, type FeedComment } from "@/components/organisms/post-comments"
import {
  AccountNotifications,
  LatestNews,
  SideActivity,
  type NotificationItem,
} from "./side-activity"

const tabTriggerClass =
  "relative inline-flex h-auto flex-none items-center justify-center rounded-none border-0 border-b-2 border-b-transparent border-t-0 border-x-0 px-3 py-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-active:border-0 data-active:border-b-2 data-active:border-b-primary data-active:border-t-0 data-active:border-x-0 data-active:text-primary data-active:font-semibold bg-transparent data-active:bg-transparent shadow-none after:hidden -mb-px"

function FeedShellContent() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<string>("feed")
  const [activePostId, setActivePostId] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)
  const lastScrollY = useRef(0)
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const permissions = useOptionalPermissions()
  const user = permissions?.user

  // Infinite query for community feed posts
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useCommunityPosts({ enabled: true, userId: user?.id ?? null })

  // Flatten posts across pages
  const activePosts: FeedPost[] = useMemo(() => {
    return data?.pages.flatMap((page) => page.items.map(toFeedPost)) ?? []
  }, [data])

  // Viewer-scoped liked state: performs the server toggle through the hook.
  const like = usePostLike()

  // Comments for the currently open post dialog.
  const activeCommentsQuery = usePostComments(activePostId)
  // Last errorUpdatedAt toasted per post.
  const reportedErrorAtByPostRef = useRef(new Map<string, number>())
  const {
    isError: commentsFailed,
    errorUpdatedAt: commentsFailedAt,
    isFetching: commentsFetching,
  } = activeCommentsQuery

  const addCommentMutation = useCreateComment({
    onSuccess: () => {
      toast.success(t("feed.commentPosted"))
    },
    onError: (err: unknown) => {
      if (isUnauthorizedError(err)) {
        openAuthDialog("login")
      } else {
        toast.error(t("feed.commentFailed"))
      }
    },
  })

  // Notifications are personal: only fetch when signed in.
  const notificationsQuery = useNotifications(user?.id ?? null)

  // "Latest news" is posts from accounts the signed-in user follows.
  const followingPostsQuery = useFollowingPosts(user?.id ?? null)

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

  const feedComments: FeedComment[] = useMemo(
    () => (activeCommentsQuery.data ?? []).map(toFeedComment),
    [activeCommentsQuery.data],
  )

  const activePost = activePosts.find((post) => post.id === activePostId) ?? null

  const handleOpenAuthor = (handle: string) => {
    void navigate({
      to: "/profile/$handle",
      params: { handle: normalizeHandle(handle) },
    })
  }

  // Report each failed comment load once. errorUpdatedAt changes per failed
  // fetch; while a refetch is running, the cached error is stale.
  useEffect(() => {
    if (activePostId === null || !commentsFailed || commentsFetching) return
    if (reportedErrorAtByPostRef.current.get(activePostId) === commentsFailedAt) {
      return
    }
    reportedErrorAtByPostRef.current.set(activePostId, commentsFailedAt)
    toast.error(t("feed.commentsLoadFailed"))
  }, [activePostId, commentsFailed, commentsFailedAt, commentsFetching, t])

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

  const submitComment = async (post: FeedPost, text: string) => {
    if (!user) {
      openAuthDialog("login")
      return false
    }
    try {
      await addCommentMutation.mutateAsync({ postId: post.id, text })
      return true
    } catch {
      // The mutation's onError has already reported the failure.
      return false
    }
  }

  const feedList = (
    <section aria-label={t("nav.feed")} className="flex min-w-0 flex-col gap-4">
      {isLoading ? (
        <div data-testid="feed-loading-skeleton" className="flex flex-col gap-4">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : (
        activePosts.map((post) => (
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
            onOpenComments={() => setActivePostId(post.id)}
            onOpenAuthor={handleOpenAuthor}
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
              notifications={notificationItems}
              posts={followingPosts.slice(0, 5)}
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
              notifications={notificationItems}
            />
          </div>
        </TabsContent>

        <TabsContent value="news" className="outline-none pt-4">
          <div className="mx-auto w-full max-w-2xl">
            <LatestNews
              posts={followingPosts}
              onOpenPost={(postId) => setActivePostId(postId)}
            />
          </div>
        </TabsContent>
      </Tabs>

      <PostCommentsDialog
        post={activePost}
        ownerId={user?.id ?? null}
        comments={feedComments}
        commentCount={activeCommentsQuery.data?.length ?? activePost?.stats.comments ?? 0}
        open={activePost !== null}
        onOpenChange={(open) => !open && setActivePostId(null)}
        onSubmitComment={submitComment}
      />
    </div>
  )
}

function FeedShellFallback() {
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
      <FeedShellContent />
    </QueryClientProvider>
  )
}

export function FeedShell() {
  const existingClient = useContext(QueryClientContext)

  if (!existingClient) {
    return <FeedShellFallback />
  }

  return <FeedShellContent />
}
