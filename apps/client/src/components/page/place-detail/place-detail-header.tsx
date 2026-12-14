import { StarIcon } from "lucide-react"

import type { Place } from "@repo/contracts"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type PlaceDetailHeaderProps = {
  place: Place
}

export function PlaceDetailHeader({ place }: PlaceDetailHeaderProps) {
  const { language, t } = useLanguage()

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
        {place.name}
      </h1>

      {place.nameKm && (
        <p
          className={cn(
            "font-medium text-muted-foreground",
            language === "km" ? "text-lg sm:text-xl" : "text-base sm:text-lg"
          )}
        >
          {place.nameKm}
        </p>
      )}

      {/* Rating and Reviews Counter */}
      {place.rating != null && (
        <div className="flex items-center gap-2 pt-1 text-sm text-foreground">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <StarIcon
              aria-hidden="true"
              className="size-4 fill-rating text-rating"
            />
            {place.rating.toFixed(1)}
          </span>
          {place.reviewsCount != null && (
            <span className="text-muted-foreground">
              ({place.reviewsCount.toLocaleString()} {t("card.comments")})
            </span>
          )}
          <span className="text-muted-foreground">·</span>
          <span className="font-medium text-muted-foreground">{place.area}</span>
        </div>
      )}
    </div>
  )
}
