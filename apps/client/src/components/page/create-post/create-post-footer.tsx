import { ImageIcon, MapPinIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/i18n"
import { BODY_MAX_LENGTH } from "@/lib/validations/post"
import { cn } from "@/lib/utils"

/** The counter stays hidden until the caption is close to the limit. */
const COUNTER_FROM = 350
const KHMER_DIGITS = ["០", "១", "២", "៣", "៤", "៥", "៦", "៧", "៨", "៩"]

/** Khmer digits, so a km count reads in the same script as its ៥០០ limit. */
function toKhmerDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => KHMER_DIGITS[Number(digit)])
}

export type CreatePostFooterProps = {
  photosOpen: boolean
  locationOpen: boolean
  bodyLength: number
  canSubmit: boolean
  submitting: boolean
  onOpenPhotos: () => void
  onToggleLocation: () => void
  onCancel: () => void
}

export function CreatePostFooter({
  photosOpen,
  locationOpen,
  bodyLength,
  canSubmit,
  submitting,
  onOpenPhotos,
  onToggleLocation,
  onCancel,
}: CreatePostFooterProps) {
  const { language, t } = useLanguage()
  const isKm = language === "km"

  return (
    <footer className="flex items-center gap-1 border-t border-border p-3 sm:px-4">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("createPost.photoButton")}
        aria-pressed={photosOpen}
        disabled={submitting}
        onClick={onOpenPhotos}
      >
        <ImageIcon />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("createPost.locationButton")}
        aria-pressed={locationOpen}
        disabled={submitting}
        onClick={onToggleLocation}
      >
        <MapPinIcon />
      </Button>

      <span className="flex-1" />

      {bodyLength > COUNTER_FROM ? (
        <span
          className={cn(
            "text-xs tabular-nums",
            bodyLength > BODY_MAX_LENGTH ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {t("createPost.bodyCount").replace(
            "{count}",
            isKm ? toKhmerDigits(bodyLength) : String(bodyLength),
          )}
        </span>
      ) : null}

      <Button type="button" variant="ghost" onClick={onCancel}>
        {t("createPost.cancel")}
      </Button>
      <Button type="submit" disabled={!canSubmit}>
        {submitting ? t("createPost.submitting") : t("createPost.submit")}
      </Button>
    </footer>
  )
}
