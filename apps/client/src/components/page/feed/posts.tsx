import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  BadgeCheckIcon,
  HeartIcon,
  MapPinIcon,
  MessageCircleIcon,
  SendIcon,
  Share2Icon,
  XIcon,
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
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription as ModalDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import type { FeedPost } from "@/data"
import { useLanguage } from "@/i18n"
import { createGoogleMapsDirectionsUrl } from "@/lib/maps"
import { sharePost } from "@/lib/share-post"
import { cn } from "@/lib/utils"

import type { FeedComment } from "./comments"

function formatCount(count: number): string {
  if (count >= 1000) {
    const k = count / 1000
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`
  }
  return String(count)
}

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

function CommentRow({
  comment,
  onReply,
}: {
  comment: FeedComment
  onReply: (author: string) => void
}) {
  const { language, t } = useLanguage()
  const [liked, setLiked] = useState(false)

  return (
    <article className="flex items-start gap-3">
      <Avatar size="default" className="size-9">
        <AvatarImage src={comment.avatar} alt={comment.author} />
        <AvatarFallback>{comment.author.slice(0, 1)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="rounded-xl bg-background px-3 py-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-sm font-semibold text-foreground">{comment.author}</span>
            <time className="text-xs text-muted-foreground">{comment.timestamp}</time>
          </div>
          <p className="pt-1 text-sm leading-relaxed text-foreground">
            {language === "km" && comment.textKm ? comment.textKm : comment.text}
          </p>
        </div>
        <div className="flex items-center gap-4 pt-1">
          <Button
            type="button"
            variant="ghost"
            aria-pressed={liked}
            onClick={() => setLiked((value) => !value)}
            className={cn("min-h-10 px-1 text-sm text-muted-foreground", liked && "text-secondary-foreground")}
          >
            {liked ? t("feed.liked") : t("feed.like")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onReply(comment.author)}
            className="min-h-10 px-1 text-sm text-muted-foreground"
          >
            {t("feed.reply")}
          </Button>
        </div>
      </div>
    </article>
  )
}

export function PostCommentsDialog({
  post,
  comments,
  commentCount,
  open,
  onOpenChange,
  onSubmitComment,
}: {
  post: FeedPost | null
  comments: FeedComment[]
  commentCount: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmitComment: (post: FeedPost, text: string) => void
}) {
  const { t } = useLanguage()
  const [commentText, setCommentText] = useState("")
  const commentsEndRef = useRef<HTMLDivElement>(null)
  const commentInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) commentsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [comments.length, open])

  if (!post) return null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = commentText.trim()
    if (!text) return
    onSubmitComment(post, text)
    setCommentText("")
  }

  const replyTo = (author: string) => {
    setCommentText((current) => `${current ? `${current} ` : ""}@${author} `)
    commentInputRef.current?.focus()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex flex-col h-[85vh] max-h-[85vh] w-[95vw] max-w-[680px] gap-0 overflow-hidden bg-popover p-0 sm:p-0 px-3 sm:px-3 text-popover-foreground shadow-lg dark:shadow-none"
      >
        <DialogHeader className="relative sticky top-0 z-10 shrink-0 -mx-3 border-b border-border bg-popover px-3 py-3 pr-14 text-left">
          <DialogTitle className="text-base leading-relaxed sm:text-lg">
            {t("feed.postDetails")}
          </DialogTitle>
          <ModalDescription className="text-sm">
            {post.author.name}
            {post.timestamp ? ` · ${post.timestamp}` : ""}
          </ModalDescription>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={t("feed.closeModal")}
                className="absolute top-2 right-3 size-10"
              />
            }
          >
            <XIcon />
          </DialogClose>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden -mx-3 px-3">
          <div className="flex flex-col gap-4 py-4 sm:gap-5 sm:py-5">
            <div className="flex items-center gap-3">
              <Avatar size="lg" className="size-10">
                <AvatarImage src={post.author.avatar} alt={post.author.name} />
                <AvatarFallback>{post.author.name.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-foreground">
                  {post.author.name}
                  {post.author.verified ? (
                    <BadgeCheckIcon aria-label={t("card.verified")} className="size-4 text-primary" />
                  ) : null}
                </p>
                <p className="text-sm text-muted-foreground">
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
                  {post.location && post.timestamp ? " · " : ""}
                  {post.timestamp ?? ""}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-base leading-relaxed text-foreground">{post.description}</p>
            </div>

            {post.image ? (
              <div className="overflow-hidden rounded-xl border border-border bg-muted">
                <AspectRatio ratio={4 / 3}>
                  <img src={post.image} alt={post.title} className="size-full object-cover" />
                </AspectRatio>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              {post.tags?.[0] ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {post.tags[0]}
                  </Badge>
                </div>
              ) : null}
              <h3 className="text-xl font-semibold leading-[1.5] text-foreground">
                {post.title}
              </h3>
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
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border py-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <HeartIcon aria-hidden="true" className="size-4 text-primary" />
                {formatCount(post.stats.likes)} {t("card.likes")}
              </span>
              <span>{formatCount(commentCount)} {t("feed.comments")}</span>
              <span>{formatCount(post.stats.views)} {t("card.views")}</span>
            </div>

            <section className="flex flex-col gap-4" aria-label={t("feed.comments")}>
              <h3 className="text-base font-semibold text-foreground">
                {t("feed.comments")} ({formatCount(commentCount)})
              </h3>
              {comments.length ? (
                <div className="flex flex-col gap-4">
                  {comments.map((comment) => (
                    <CommentRow key={comment.id} comment={comment} onReply={replyTo} />
                  ))}
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("feed.noComments")}
                </p>
              )}
              <div ref={commentsEndRef} />
            </section>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="sticky bottom-0 z-10 shrink-0 -mx-3 border-t border-border bg-popover px-3 py-3"
        >
          <Field orientation="horizontal" className="items-center gap-2">
            <FieldLabel htmlFor="feed-comment-input" className="sr-only">
              {t("feed.commentPlaceholder")}
            </FieldLabel>
            <Input
              ref={commentInputRef}
              id="feed-comment-input"
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              placeholder={t("feed.commentPlaceholder")}
              className="h-11 min-w-0 bg-background text-base"
              autoComplete="off"
            />
            <Button type="submit" disabled={!commentText.trim()} className="min-h-11">
              <SendIcon data-icon="inline-start" />
              <span className="hidden sm:inline">{t("feed.submitComment")}</span>
            </Button>
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  )
}
