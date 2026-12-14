import { MapPinIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type CreatePostLocationFieldProps = {
  open: boolean
  name: string
  url: string
  onNameChange: (value: string) => void
  onUrlChange: (value: string) => void
  onRemove: () => void
}

export function CreatePostLocationField({
  open,
  name,
  url,
  onNameChange,
  onUrlChange,
  onRemove,
}: CreatePostLocationFieldProps) {
  const { language, t } = useLanguage()
  const isKm = language === "km"

  if (open) {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <MapPinIcon aria-hidden="true" className="size-3.5 text-primary" />
            {t("createPost.locationButton")}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t("createPost.removeLocation")}
            onClick={onRemove}
          >
            <XIcon className="size-3.5" />
          </Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={name}
            placeholder={t("createPost.locationNamePlaceholder")}
            aria-label={t("createPost.locationNameLabel")}
            className="h-10 text-sm"
            onChange={(event) => onNameChange(event.target.value)}
          />
          <Input
            value={url}
            placeholder={t("createPost.locationUrlPlaceholder")}
            aria-label={t("createPost.locationUrlLabel")}
            className="h-10 text-sm"
            onChange={(event) => onUrlChange(event.target.value)}
          />
        </div>
      </div>
    )
  }

  const trimmedName = name.trim()
  if (!trimmedName) return null

  return (
    <div className="w-fit">
      <span
        className={cn(
          "flex items-center gap-1.5 rounded-full bg-secondary py-1 pl-2.5 pr-1 text-secondary-foreground",
          isKm ? "text-sm" : "text-xs",
        )}
      >
        <MapPinIcon aria-hidden="true" className="size-3.5 text-primary" />
        <span>{trimmedName}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("createPost.removeLocation")}
          onClick={onRemove}
        >
          <XIcon className="size-3" />
        </Button>
      </span>
    </div>
  )
}
