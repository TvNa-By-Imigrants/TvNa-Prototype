import { Link } from "@tanstack/react-router"
import { CompassIcon, FileQuestionIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/i18n"

export type ProfileEmptyStateProps = {
  title: string
  body: string
}

export function ProfileEmptyState({ title, body }: ProfileEmptyStateProps) {
  const { t } = useLanguage()

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <FileQuestionIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-medium text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
      <Link to="/place">
        <Button variant="outline" className="gap-2">
          <CompassIcon aria-hidden="true" className="size-4" />
          {t("profile.explorePlaces")}
        </Button>
      </Link>
    </div>
  )
}
