import { FlameIcon } from "lucide-react"

import { FeedCard } from "@/components/cards"
import { feedPosts } from "@/data"
import { useLanguage } from "@/i18n"

export function FeedPage() {
  const { t } = useLanguage()

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <FlameIcon aria-hidden="true" className="size-6 text-rating" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t("discovery.feedTitle")}
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("discovery.feedSubtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {feedPosts.map((post) => (
          <FeedCard key={post.id} post={post} />
        ))}
      </div>
    </div>
  )
}
