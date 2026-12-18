import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  BadgeCheckIcon,
  HeartIcon,
  MapPinIcon,
  SendIcon,
  XIcon,
} from "lucide-react"

import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import type { FeedPost } from "@/data"
import { useLanguage } from "@/i18n"
import { createGoogleMapsDirectionsUrl } from "@/lib/maps"
import { cn } from "@/lib/utils"

import type { FeedComment } from "./comments"
import { formatCount } from "@/lib/format-count"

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

/** Moves text typed while signed out to the user who has now signed in. */
function adoptSignedOutDrafts(drafts: Record<string, string>, ownerId: string) {
  const next: Record<string, string> = {}
  const adopted: Record<string, string> = {}
  for (const [key, text] of Object.entries(drafts)) {
    if (!key.startsWith(":")) next[key] = text
    else if (text) adopted[`${ownerId}${key}`] = text
  }
  return { ...next, ...adopted }
}

export function PostCommentsDialog({
  post,
  ownerId,
  comments,
  commentCount,
  open,
  onOpenChange,
  onSubmitComment,
}: {
  post: FeedPost | null
  /** Signed-in user's id, or null. Drafts are private to their owner. */
  ownerId: string | null
  comments: FeedComment[]
  commentCount: number
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Resolves true once the comment is posted; otherwise the draft is kept. */
  onSubmitComment: (post: FeedPost, text: string) => Promise<boolean>
}) {
  const { t } = useLanguage()
  // Unsent text and in-flight submits, keyed by "ownerId:postId". The owner is
  // empty while signed out.
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(new Set())
  const pendingRef = useRef(new Set<string>())
  const commentsEndRef = useRef<HTMLDivElement>(null)
  const commentInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) commentsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [comments.length, open])

  // Adjusted during render so the signed-out draft never flashes empty.
  if (ownerId && Object.keys(drafts).some((key) => key.startsWith(":"))) {
    setDrafts(adoptSignedOutDrafts(drafts, ownerId))
  }

  if (!post) return null

  const draftKey = `${ownerId ?? ""}:${post.id}`
  const commentText = drafts[draftKey] ?? ""
  const pending = pendingKeys.has(draftKey)

  const setCommentText = (next: string) => {
    setDrafts((current) => ({ ...current, [draftKey]: next }))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = commentText.trim()
    // The ref also blocks a repeat submit that arrives before the re-render.
    if (!text || pendingRef.current.has(draftKey)) return
    pendingRef.current.add(draftKey)
    setPendingKeys(new Set(pendingRef.current))
    void onSubmitComment(post, text)
      .catch(() => false)
      .then((posted) => {
        pendingRef.current.delete(draftKey)
        setPendingKeys(new Set(pendingRef.current))
        if (!posted) return
        // Keep anything typed while the request was in flight.
        setDrafts((current) =>
          current[draftKey]?.trim() === text ? { ...current, [draftKey]: "" } : current,
        )
      })
  }

  const replyTo = (author: string) => {
    setCommentText(`${commentText ? `${commentText} ` : ""}@${author} `)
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
            <Button type="submit" disabled={pending || !commentText.trim()} className="min-h-11">
              <SendIcon data-icon="inline-start" />
              <span className="hidden sm:inline">{t("feed.submitComment")}</span>
            </Button>
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  )
}
