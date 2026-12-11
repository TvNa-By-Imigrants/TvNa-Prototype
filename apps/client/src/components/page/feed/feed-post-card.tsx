import { useState } from "react"
import {
  BadgeCheckIcon,
  HeartIcon,
  MapPinIcon,
  MessageCircleIcon,
  Share2Icon,
} from "lucide-react"

import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { FeedPost } from "@/data"
import { useLanguage } from "@/i18n"
import { createGoogleMapsDirectionsUrl } from "@/lib/maps"
import { sharePost } from "@/lib/share-post"
import { cn } from "@/lib/utils"

import { formatCount } from "./format-count"

function AuthorLine({
  post,
  onOpenAuthor,
}: {
  post: FeedPost
  onOpenAuthor?: (handle: string) => void
}) {
  const { t } = useLanguage()

  const handleOpenAuthor = () => {
    const target = post.author.handle ?? post.author.id
    if (target && onOpenAuthor) {
      onOpenAuthor(target.replace(/^@/, ""))
    }
  }

  const isClickableAuthor = Boolean(
    (post.author.handle || post.author.id) && onOpenAuthor,
  )

  return (
    <div className="flex min-w-0 items-center gap-3">
      {isClickableAuthor ? (
        <button
          type="button"
          onClick={handleOpenAuthor}
          aria-label={post.author.name}
          className="rounded-full focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Avatar size="lg" className="size-10">
            <AvatarImage src={post.author.avatar} alt={post.author.name} />
            <AvatarFallback>{post.author.name.slice(0, 1)}</AvatarFallback>
          </Avatar>
        </button>
      ) : (
        <Avatar size="lg" className="size-10">
          <AvatarImage src={post.author.avatar} alt={post.author.name} />
          <AvatarFallback>{post.author.name.slice(0, 1)}</AvatarFallback>
        </Avatar>
      )}

      <div className="flex min-w-0 flex-col gap-0.5 text-left">
        <div className="flex items-center gap-1.5">
          {isClickableAuthor ? (
            <button
              type="button"
              onClick={handleOpenAuthor}
              className="group/author inline-flex items-center gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="truncate text-base font-semibold text-foreground group-hover/author:text-primary">
                {post.author.name}
              </span>
              {post.author.verified ? (
                <BadgeCheckIcon
                  aria-label={t("card.verified")}
                  className="size-4 shrink-0 text-primary"
                />
              ) : null}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="truncate text-base font-semibold text-foreground">
                {post.author.name}
              </span>
              {post.author.verified ? (
                <BadgeCheckIcon
                  aria-label={t("card.verified")}
                  className="size-4 shrink-0 text-primary"
                />
              ) : null}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
          {post.location ? (
            <a
              href={post.locationUrl || createGoogleMapsDirectionsUrl(post.location)}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-primary hover:underline"
            >
              {post.location}
            </a>
          ) : null}
          {post.location && post.timestamp ? <span aria-hidden="true">·</span> : null}
          {post.timestamp ? <time className="text-xs">{post.timestamp}</time> : null}
        </div>
      </div>
    </div>
  )
}

export type FeedPostCardProps = {
  post: FeedPost
  commentCount: number
  liked?: boolean
  onLikeToggle?: (postId: string, nextLiked: boolean) => void
  onOpenComments: (post: FeedPost) => void
  onOpenAuthor?: (handle: string) => void
  onShare?: (post: FeedPost) => void
}

export function FeedPostCard({
  post,
  commentCount,
  liked: controlledLiked,
  onLikeToggle,
  onOpenComments,
  onOpenAuthor,
  onShare,
}: FeedPostCardProps) {
  const { language, t } = useLanguage()
  const [internalLiked, setInternalLiked] = useState<boolean>(Boolean(post.liked))
  const liked = controlledLiked !== undefined ? controlledLiked : internalLiked
  const [imageLoading, setImageLoading] = useState(true)

  const baseLikes = post.stats.likes - (post.liked ? 1 : 0)
  const currentLikes = Math.max(0, baseLikes + (liked ? 1 : 0))

  const handleLike = () => {
    const next = !liked
    if (controlledLiked === undefined) {
      setInternalLiked(next)
    }
    onLikeToggle?.(post.id, next)
  }

  const handleShare = async () => {
    if (onShare) {
      onShare(post)
    } else {
      await sharePost(post, { successToast: t("card.linkCopied") })
    }
  }

  return (
    <Card className="gap-0 overflow-hidden border-border p-0 shadow-sm transition-shadow duration-200 hover:shadow-md dark:shadow-none dark:hover:shadow-none">
      <CardHeader className="gap-3 pt-2 pb-0">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <AuthorLine post={post} onOpenAuthor={onOpenAuthor} />
        </div>
        <button
          type="button"
          onClick={() => onOpenComments(post)}
          className="w-full text-left text-base leading-relaxed text-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
          aria-label={`${t("feed.postDetails")}: ${post.title}`}
        >
          {post.description}
        </button>
      </CardHeader>

      {post.image ? (
        <CardContent className="px-0 pt-2">
          <button
            type="button"
            onClick={() => onOpenComments(post)}
            aria-label={`${t("feed.postDetails")}: ${post.title}`}
            className="group/media relative block w-full overflow-hidden bg-muted text-left focus-visible:outline-2 focus-visible:outline-ring"
          >
            {imageLoading ? <Skeleton className="absolute inset-0 z-10 rounded-none" /> : null}
            <AspectRatio ratio={4 / 3}>
              <img
                src={post.image}
                alt={`${post.title}${post.location ? ` — ${post.location}` : ""}`}
                loading="lazy"
                onLoad={() => setImageLoading(false)}
                onError={() => setImageLoading(false)}
                className={cn(
                  "size-full object-cover transition-transform duration-300 group-hover/media:scale-[1.02]",
                  imageLoading && "opacity-0",
                )}
              />
            </AspectRatio>
          </button>
        </CardContent>
      ) : null}

      <CardContent className="flex flex-col gap-2 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {post.tags?.[0] ? (
            <Badge variant="secondary" className={language === "km" ? "h-auto text-sm" : ""}>
              {post.tags[0]}
            </Badge>
          ) : null}
        </div>
        <CardTitle className="text-xl font-semibold leading-[1.5]">
          {post.title}
        </CardTitle>
        {post.location ? (
          <a
            href={post.locationUrl || createGoogleMapsDirectionsUrl(post.location)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-2 text-sm leading-relaxed text-muted-foreground transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            aria-label={`${post.location} (Google Maps)`}
          >
            <MapPinIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{post.location}</span>
          </a>
        ) : null}
      </CardContent>

      <CardFooter className="mt-auto flex items-center gap-1 border-t border-border bg-transparent p-1 sm:p-1.5">
        <Button
          type="button"
          variant="ghost"
          size="lg"
          aria-pressed={liked}
          aria-label={liked ? t("feed.unlike") : t("feed.like")}
          onClick={handleLike}
          className={cn(
            "flex-1 justify-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground",
            liked && "font-semibold text-primary hover:text-primary",
          )}
        >
          <HeartIcon aria-hidden="true" className={cn(liked && "fill-current text-primary")} />
          <span>{formatCount(currentLikes)}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          aria-label={`${t("feed.comments")} ${commentCount}`}
          onClick={() => onOpenComments(post)}
          className="flex-1 justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <MessageCircleIcon aria-hidden="true" />
          <span>{formatCount(commentCount)}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          aria-label={t("feed.share")}
          onClick={handleShare}
          className="flex-1 justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Share2Icon aria-hidden="true" />
          <span>{t("feed.share")}</span>
        </Button>
      </CardFooter>
    </Card>
  )
}
