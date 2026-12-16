import { FeedCard } from "@/components/cards"
import type { FeedPost } from "@/data"
import { useLanguage } from "@/i18n"

import { ProfileEmptyState } from "./profile-empty-state"

export type ProfilePostListProps = {
  posts: FeedPost[]
  avatar?: string
}

export function ProfilePostList({ posts, avatar }: ProfilePostListProps) {
  const { t } = useLanguage()

  if (posts.length === 0) {
    return (
      <ProfileEmptyState
        title={t("profile.emptyPostsTitle")}
        body={t("profile.emptyPostsBody")}
        action={{ label: "profile.explorePlaces", to: "/place" }}
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {posts.map((post) => (
        <FeedCard
          key={post.id}
          post={{
            ...post,
            author: {
              ...post.author,
              avatar: avatar ?? post.author.avatar,
            },
          }}
          variant="full"
        />
      ))}
    </div>
  )
}
