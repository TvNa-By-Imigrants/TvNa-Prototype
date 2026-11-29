import { useEffect, useRef, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { toast } from "sonner"

import { feedPosts, type FeedPost } from "@/data"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { useLanguage } from "@/i18n"
import { normalizeHandle } from "@/types/profile"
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

const tabTriggerClass =
  "relative inline-flex h-auto flex-none items-center justify-center rounded-none border-0 border-b-2 border-b-transparent border-t-0 border-x-0 px-3 py-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-active:border-0 data-active:border-b-2 data-active:border-b-primary data-active:border-t-0 data-active:border-x-0 data-active:text-primary data-active:font-semibold bg-transparent data-active:bg-transparent shadow-none after:hidden -mb-px"

export function FeedShell({
  posts = feedPosts,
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
  const [likedIds, setLikedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>(initialLikedPostIds)
    for (const p of posts) {
      if (p.liked) initial.add(p.id)
    }
    return initial
  })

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

  const activePost = posts.find((post) => post.id === activePostId) ?? null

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

  const handleLikeToggle = (postId: string, nextLiked: boolean) => {
    setLikedIds((prev) => {
      const next = new Set(prev)
      if (nextLiked) next.add(postId)
      else next.delete(postId)
      return next
    })
    onLikeToggle?.(postId, nextLiked)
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
      {posts.map((post) => (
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
      ))}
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
