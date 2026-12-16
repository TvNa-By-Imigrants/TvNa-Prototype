import { Badge } from "@/components/ui/badge"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

// GitHub's line treatment: the underline belongs to the label, not the row.
const tabTriggerClass =
  "h-auto flex-none rounded-none border-0 pr-3 pl-0 pb-2.5 text-sm font-medium text-muted-foreground after:bottom-0 after:h-0.5 after:bg-primary after:opacity-0 hover:text-foreground data-active:border-0 data-active:bg-transparent data-active:text-foreground data-active:after:opacity-100"

export type ProfileTab = "posts" | "saved"

export type ProfileTabsProps = {
  tab: ProfileTab
  isOwner: boolean
  onTabChange: (tab: ProfileTab) => void
}

export function ProfileTabs({ tab, isOwner, onTabChange }: ProfileTabsProps) {
  const { t } = useLanguage()

  return (
    <div className="sticky top-[var(--header-h,4rem)] z-30 mt-4 border-b border-border bg-background/95 backdrop-blur">
      <div role="tablist" aria-label={t("profile.tabPosts")} className="flex gap-1">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "posts"}
          data-active={tab === "posts" ? "" : undefined}
          onClick={() => onTabChange("posts")}
          className={cn(tabTriggerClass, tab === "posts" && "text-foreground")}
        >
          {t("profile.tabPosts")}
        </button>
        {isOwner ? (
          <button
            type="button"
            role="tab"
            aria-selected={tab === "saved"}
            data-active={tab === "saved" ? "" : undefined}
            onClick={() => onTabChange("saved")}
            className={cn(tabTriggerClass, tab === "saved" && "text-foreground")}
          >
            {t("profile.tabSaved")}{" "}
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] max-sm:hidden">
              {t("profile.onlyYou")}
            </Badge>
          </button>
        ) : null}
      </div>
    </div>
  )
}
