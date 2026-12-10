import { useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  BadgeCheckIcon,
  MapPinIcon,
  MessageCircleIcon,
  Share2Icon,
  ThumbsUpIcon,
} from "lucide-react"

import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PostCommentsDialog } from "@/components/page/feed/posts"
import { toFeedComment, type FeedComment } from "@/components/page/feed/comments"
import type { FeedPost } from "@/data"
import { usePostLike } from "@/features/feed"
import { normalizeHandle } from "@/types/profile"
import { useLanguage } from "@/i18n"
import { createGoogleMapsDirectionsUrl } from "@/lib/maps"
import { openAuthDialog } from "@/lib/auth-dialog"
import { createComment, fetchComments } from "@/lib/comments-api"
import { useOptionalPermissions } from "@/lib/permissions"
import { sharePost } from "@/lib/share-post"
import { cn } from "@/lib/utils"

function formatCount(count: number): string {
  if (count >= 1000) {
    const k = count / 1000
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`
  }
  return String(count)
}

export type FeedCardProps = {
  post: FeedPost
  className?: string
  /** `full` reorders the card for a one-column feed; grid keeps photo first. */
  variant?: "grid" | "full"
  /** Controlled liked state. When omitted, the card manages optimistic state internally. */
  liked?: boolean
  /** Callback fired immediately when like state toggles. */
  onLikeToggle?: (postId: string, nextLiked: boolean) => void
  /** Optional custom share handler. Defaults to native share with clipboard fallback. */
  onShare?: (post: FeedPost) => void
  /** Optional comment click handler. */
  onComment?: (post: FeedPost) => void
}

/**
 * Social / promo feed card built strictly with shadcn primitives:
 * Card + AspectRatio + Button.
 *
 * Supports optimistic UI for liking and unliking, native Web Share,
 * and fallback clipboard copying with confirmation toast.
 */
export function FeedCard({
  post,
  className,
  variant = "grid",
  liked,
  onLikeToggle,
  onShare,
  onComment,
}: FeedCardProps) {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const permissions = useOptionalPermissions()
  const user = permissions?.user
  const full = variant === "full"

  const [internalLiked, setInternalLiked] = useState<boolean>(Boolean(post.liked))
  const like = usePostLike()

  // Displayed liked state: the `liked` prop when controlled, the local flag
  // when callback-driven, or the viewer-scoped hook on the fallback path.
  const isLiked =
    liked !== undefined
      ? liked
      : onLikeToggle
        ? internalLiked
        : like.liked(post.id, Boolean(post.liked))

  const [commentsOpen, setCommentsOpen] = useState(false)
  const [comments, setComments] = useState<FeedComment[]>([])
  const [commentCount, setCommentCount] = useState(post.stats.comments)

  const baseLikes = post.stats.likes - (post.liked ? 1 : 0)
  const currentLikes =
    liked !== undefined || onLikeToggle
      ? Math.max(0, baseLikes + (isLiked ? 1 : 0))
      : like.likesCount(post.id, Boolean(post.liked), post.stats.likes)

  const handleLikeToggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (liked !== undefined) {
      onLikeToggle?.(post.id, !liked)
      return
    }
    if (onLikeToggle) {
      const nextLiked = !isLiked
      setInternalLiked(nextLiked)
      onLikeToggle(post.id, nextLiked)
      return
    }
    // Self-contained fallback (home/profile cards): single like path via the hook.
    if (!user) {
      openAuthDialog("login")
      return
    }
    like.toggle(post.id, Boolean(post.liked))
  }

  const handleShare = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (onShare) {
      onShare(post)
    } else {
      await sharePost(post, { successToast: t("card.linkCopied") })
    }
  }

  const openComments = () => {
    setCommentsOpen(true)
    fetchComments(post.id)
      .then((items) => {
        setComments(items.map(toFeedComment))
        setCommentCount(items.length)
      })
      .catch(() => {
        setComments([])
        setCommentCount(post.stats.comments)
      })
  }

  const submitComment = (_post: FeedPost, text: string) => {
    if (!user) {
      openAuthDialog("login")
      return
    }
    createComment(post.id, text)
      .then((comment) => {
        setComments((current) => [...current, toFeedComment(comment)])
        setCommentCount((current) => current + 1)
      })
      .catch(() => {})
  }

  const handleComment = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (onComment) {
      onComment(post)
    } else {
      openComments()
    }
  }

  // Browsing an author is public; visitors navigate directly to the author profile.
  const openAuthor = () => {
    const target = post.author.handle ?? post.author.id
    if (!target) return
    navigate({
      to: "/profile/$handle",
      params: { handle: normalizeHandle(target) },
    })
  }

  const hasImage = post.image.length > 0
  const photo = hasImage ? (
    <AspectRatio
      ratio={16 / 9}
      className={cn(
        "overflow-hidden bg-muted",
        full ? "mx-4 rounded-lg" : "rounded-t-xl",
      )}
    >
      <img
        src={post.image}
        alt={post.title}
        loading="lazy"
        className="size-full object-cover"
      />
    </AspectRatio>
  ) : null

  return (
    <>
      <Card className={cn("h-full pt-3", className)}>
      {full ? null : photo}

      <CardHeader className={cn(full && "pt-4")}>
        <button
          type="button"
          onClick={openAuthor}
          disabled={!post.author.handle && !post.author.id}
          className="flex w-fit items-center gap-2 text-left disabled:cursor-default"
        >
          {post.author.avatar ? (
            <img
              src={post.author.avatar}
              alt={post.author.name}
              className="size-7 shrink-0 rounded-full object-cover ring-1 ring-border"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
            >
              {post.author.name.charAt(0)}
            </span>
          )}
          <span className="text-sm font-medium text-foreground">
            {post.author.name}
          </span>
          {post.author.verified ? (
            <BadgeCheckIcon
              aria-label={t("card.verified")}
              className="size-4 text-primary"
            />
          ) : null}
          {full && post.timestamp ? (
            <span className="text-xs text-muted-foreground">· {post.timestamp}</span>
          ) : null}
        </button>

        <CardTitle className={cn(!full && "line-clamp-1")}>{post.title}</CardTitle>
        <CardDescription className={cn(!full && "line-clamp-2")}>
          {post.description}
        </CardDescription>
        {full && post.location ? (
          <a
            href={post.locationUrl || createGoogleMapsDirectionsUrl(post.location)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            aria-label={`${post.location} (Google Maps)`}
          >
            <MapPinIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span>{post.location}</span>
          </a>
        ) : null}
      </CardHeader>

      {full ? photo : null}

      <CardFooter className="mt-auto gap-1 border-t border-border/50 bg-transparent p-1">
        <Button
          type="button"
          variant="ghost"
          size="lg"
          aria-pressed={isLiked}
          aria-label={isLiked ? t("card.unlike") : t("card.like")}
          onClick={handleLikeToggle}
          className={cn(
            "flex-1 justify-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground",
            isLiked && "font-semibold text-primary hover:text-primary",
          )}
        >
          <ThumbsUpIcon
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 transition-transform active:scale-125",
              isLiked && "fill-current text-primary",
            )}
          />
          <span>{formatCount(currentLikes)}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="lg"
          aria-label={t("card.comments")}
          onClick={handleComment}
          className="flex-1 justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <MessageCircleIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>{formatCount(commentCount)}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="lg"
          aria-label={t("card.share")}
          onClick={handleShare}
          className="flex-1 justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Share2Icon aria-hidden="true" className="size-4 shrink-0" />
          <span>{t("card.share")}</span>
        </Button>
      </CardFooter>
      </Card>

      <PostCommentsDialog
        post={commentsOpen ? post : null}
        comments={comments}
        commentCount={commentCount}
        open={commentsOpen}
        onOpenChange={(open) => setCommentsOpen(open)}
        onSubmitComment={submitComment}
      />
    </>
  )
}
