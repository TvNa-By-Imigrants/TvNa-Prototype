import type { SessionUser } from "@repo/contracts"

import { DialogTitle } from "@/components/ui/dialog"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type CreatePostHeaderProps = {
  user: SessionUser
}

export function CreatePostHeader({ user }: CreatePostHeaderProps) {
  const { language, t } = useLanguage()
  const isKm = language === "km"

  return (
    <header className="flex items-center gap-3 p-4 pr-12 sm:p-6 sm:pr-14">
      <Avatar name={user.name} image={user.image} />
      <div className="flex min-w-0 flex-col">
        <DialogTitle className="text-base">{t("createPost.title")}</DialogTitle>
        <span
          className={cn(
            "w-fit rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground",
            isKm ? "text-sm" : "text-xs",
          )}
        >
          {t("createPost.audience")}
        </span>
      </div>
    </header>
  )
}

function Avatar({ name, image }: { name: string; image?: string | null }) {
  if (image) {
    return (
      <img
        src={image}
        alt=""
        className="size-9 shrink-0 rounded-full object-cover ring-1 ring-border"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground"
    >
      {name.charAt(0)}
    </span>
  )
}
