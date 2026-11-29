import {
  BellIcon,
  HeartIcon,
  MessageCircleIcon,
  NewspaperIcon,
  UserRoundPlusIcon,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { feedPosts } from "@/data"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

type NotificationItem = {
  id: string
  kind: "like" | "comment" | "follow"
  name: string
  handle?: string
  avatar: string
  timestamp: string
  postId?: string
  excerpt?: string
}

const accountNotifications: NotificationItem[] = [
  {
    id: "notification-like-1",
    kind: "like",
    name: "Sophea",
    handle: "sophea",
    avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371422/jdhsjohou8bcuabgqxgz.webp",
    timestamp: "15m ago",
    postId: "feed-1",
  },
  {
    id: "notification-comment-1",
    kind: "comment",
    name: "Lina Chen",
    avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371399/sbdjdep7xmzykdiwdak9.webp",
    timestamp: "1h ago",
    postId: "feed-1",
    excerpt: "What time does everyone meet? I would love to join.",
  },
  {
    id: "notification-follow-1",
    kind: "follow",
    name: "Ashxioo",
    handle: "ashxioo",
    avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371399/sbdjdep7xmzykdiwdak9.webp",
    timestamp: "2h ago",
  },
  {
    id: "notification-like-2",
    kind: "like",
    name: "Vichea",
    handle: "vichea",
    avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371405/rca5e1q6dy4cqhwtzuhi.webp",
    timestamp: "3h ago",
    postId: "feed-2",
  },
  {
    id: "notification-comment-2",
    kind: "comment",
    name: "Sokha Vanna",
    avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371405/rca5e1q6dy4cqhwtzuhi.webp",
    timestamp: "5h ago",
    postId: "feed-2",
    excerpt: "This thrift spot has the best vintage jackets in town!",
  },
  {
    id: "notification-follow-2",
    kind: "follow",
    name: "Chayy",
    handle: "chayy",
    avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371422/jdhsjohou8bcuabgqxgz.webp",
    timestamp: "1d ago",
  },
]

const mockFollowedHandles = new Set(["chayy", "ashxioo"])

function NotificationIcon({ kind }: { kind: NotificationItem["kind"] }) {
  if (kind === "like") return <HeartIcon aria-hidden="true" className="size-3 fill-current" />
  if (kind === "comment") return <MessageCircleIcon aria-hidden="true" className="size-3" />
  return <UserRoundPlusIcon aria-hidden="true" className="size-3" />
}

export function AccountNotifications({
  limit,
  onOpenPost,
  onOpenAuthor,
  onSeeAll,
}: {
  limit?: number
  onOpenPost?: (postId: string) => void
  onOpenAuthor?: (handle: string) => void
  onSeeAll?: () => void
}) {
  const { language, t } = useLanguage()
  const items = limit ? accountNotifications.slice(0, limit) : accountNotifications

  const notificationText = (item: NotificationItem) => {
    if (item.kind === "like") return t("feed.notificationLike").replace("{name}", item.name)
    if (item.kind === "comment") return t("feed.notificationComment").replace("{name}", item.name)
    return t("feed.notificationFollow").replace("{name}", item.name)
  }

  return (
    <Card className="border-border shadow-sm dark:shadow-none">
      <CardHeader className="flex items-center justify-between gap-2 px-4 pt-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold leading-snug">
          <BellIcon aria-hidden="true" className="size-5 text-primary" />
          {t("feed.notificationsTitle")}
        </CardTitle>
        <Badge variant="secondary" className={language === "km" ? "h-auto text-sm" : undefined}>
          {t("feed.notificationCount")}
        </Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 px-2 pb-2">
        {items.map((item) => {
          const action = () => {
            if (item.kind === "follow" && item.handle) {
              onOpenAuthor?.(item.handle)
              return
            }
            if (item.postId) onOpenPost?.(item.postId)
          }
          const Icon = NotificationIcon

          return (
            <Button
              key={item.id}
              type="button"
              variant="ghost"
              onClick={action}
              className="h-auto min-h-14 w-full justify-start gap-3 rounded-lg px-2 py-2 text-left whitespace-normal"
            >
              <span className="relative shrink-0">
                <Avatar size="default" className="size-10">
                  <AvatarImage src={item.avatar} alt={item.name} />
                  <AvatarFallback>{item.name.slice(0, 1)}</AvatarFallback>
                </Avatar>
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-card text-primary-foreground",
                    item.kind === "like"
                      ? "bg-primary"
                      : item.kind === "comment"
                        ? "bg-secondary-foreground"
                        : "bg-success",
                  )}
                >
                  <Icon kind={item.kind} />
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm leading-relaxed text-foreground">
                  {notificationText(item)}
                </span>
                {item.excerpt ? (
                  <span className="line-clamp-1 max-w-[220px] truncate text-xs leading-relaxed text-muted-foreground">
                    “{item.excerpt.length > 36 ? `${item.excerpt.slice(0, 36)}...` : item.excerpt}”
                  </span>
                ) : null}
                <time className="text-xs text-muted-foreground">{item.timestamp}</time>
              </span>
            </Button>
          )
        })}
      </CardContent>
      {onSeeAll && accountNotifications.length > (limit ?? 0) ? (
        <div className="border-t border-border/60 px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onSeeAll}
            className="w-full text-xs font-semibold text-primary hover:text-primary"
          >
            {t("feed.seeAll")}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

export function LatestNews({ onOpenPost }: { onOpenPost?: (postId: string) => void }) {
  const { t } = useLanguage()
  const followedPosts = feedPosts.filter((post) =>
    mockFollowedHandles.has(post.author.handle?.replace(/^@/, "") ?? ""),
  )

  return (
    <Card className="border-border shadow-sm dark:shadow-none">
      <CardHeader className="px-4 pt-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold leading-snug">
          <NewspaperIcon aria-hidden="true" className="size-5 text-primary" />
          {t("feed.latestNews")}
        </CardTitle>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("feed.latestFromFollowing")}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col px-3 pb-1">
        {followedPosts.map((post, index) => (
          <div key={post.id}>
            {index > 0 ? <Separator /> : null}
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenPost?.(post.id)}
              className="h-auto min-h-16 w-full justify-start gap-3 rounded-lg px-2 py-3 text-left whitespace-normal"
            >
              <Avatar size="default" className="size-9">
                <AvatarImage src={post.author.avatar} alt={post.author.name} />
                <AvatarFallback>{post.author.name.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">
                    {post.author.name}
                  </span>
                  <time className="shrink-0 text-xs text-muted-foreground">
                    {post.timestamp}
                  </time>
                </span>
                <span className="text-sm leading-relaxed text-foreground">
                  {t("feed.newPostBy").replace("{title}", post.title)}
                </span>
              </span>
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function ActivityContent({
  onOpenPost,
  onOpenAuthor,
  onSeeAll,
}: {
  onOpenPost?: (postId: string) => void
  onOpenAuthor?: (handle: string) => void
  onSeeAll?: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <AccountNotifications
        limit={3}
        onOpenPost={onOpenPost}
        onOpenAuthor={onOpenAuthor}
        onSeeAll={onSeeAll}
      />
      <LatestNews onOpenPost={onOpenPost} />
    </div>
  )
}

export function SideActivity({
  onOpenPost,
  onOpenAuthor,
  onSeeAll,
}: {
  onOpenPost?: (postId: string) => void
  onOpenAuthor?: (handle: string) => void
  onSeeAll?: () => void
}) {
  return (
    <aside className="hidden lg:sticky lg:top-[calc(var(--header-h,4rem)+1rem)] lg:block lg:self-start">
      <ActivityContent
        onOpenPost={onOpenPost}
        onOpenAuthor={onOpenAuthor}
        onSeeAll={onSeeAll}
      />
    </aside>
  )
}
