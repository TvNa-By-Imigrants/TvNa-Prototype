import { useContext, useMemo, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  QueryClient,
  QueryClientContext,
  QueryClientProvider,
} from "@tanstack/react-query"

import { PostCommentsDialog } from "@/components/organisms/post-comments"
import { toFeedPost, type FeedPost } from "@/data"
import { useCommunityPosts, usePostLike } from "@/features/feed"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { useLanguage } from "@/i18n"
import { normalizeHandle } from "@/types/profile"
import { useOptionalPermissions } from "@/lib/permissions"
import { cn } from "@/lib/utils"

import { FeedList } from "./feed-list"
import { AccountNotifications, LatestNews, SideActivity } from "./side-activity"
import { useFeedActivity } from "./use-feed-activity"
import { useHideOnScroll } from "./use-hide-on-scroll"
import { useInfiniteSentinel } from "./use-infinite-sentinel"
import { usePostCommentThread } from "./use-post-comment-thread"

const tabTriggerClass =
  "relative inline-flex h-auto flex-none items-center justify-center rounded-none border-0 border-b-2 border-b-transparent border-t-0 border-x-0 px-3 py-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-active:border-0 data-active:border-b-2 data-active:border-b-primary data-active:border-t-0 data-active:border-x-0 data-active:text-primary data-active:font-semibold bg-transparent data-active:bg-transparent shadow-none after:hidden -mb-px"

function FeedShellContent() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<string>("feed")
  const hidden = useHideOnScroll()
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

  const sentinelRef = useInfiniteSentinel({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  })
  const {
    activePostId,
    setActivePostId,
    comments: feedComments,
    loadedCount,
    submitComment,
  } = usePostCommentThread(user)
  const { followingPosts, notificationItems } = useFeedActivity(user?.id ?? null)

  const activePost = activePosts.find((post) => post.id === activePostId) ?? null

  const handleOpenAuthor = (handle: string) => {
    void navigate({
      to: "/profile/$handle",
      params: { handle: normalizeHandle(handle) },
    })
  }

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

            <FeedList
              posts={activePosts}
              isLoading={isLoading}
              isFetchingNextPage={isFetchingNextPage}
              hasNextPage={hasNextPage}
              sentinelRef={sentinelRef}
              like={like}
              onOpenComments={setActivePostId}
              onOpenAuthor={handleOpenAuthor}
            />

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
        commentCount={loadedCount ?? activePost?.stats.comments ?? 0}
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
