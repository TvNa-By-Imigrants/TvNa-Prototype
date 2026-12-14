import { useState } from "react"
import { StarIcon } from "lucide-react"

import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

/**
 * Interactive 5-star mockup with instant feedback (D22: local only).
 */
export function PlaceDetailRating() {
  const { t } = useLanguage()

  const [userRating, setUserRating] = useState<number | null>(null)
  const [hoverRating, setHoverRating] = useState<number | null>(null)

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
      <h3 className="text-sm font-semibold text-foreground">
        {t("placeDetail.rateThisPlace")}
      </h3>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => {
            const isFilled =
              (hoverRating !== null && star <= hoverRating) ||
              (hoverRating === null && userRating !== null && star <= userRating)

            return (
              <button
                key={star}
                type="button"
                onClick={() => setUserRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(null)}
                aria-label={`Rate ${star} stars`}
                className="p-1 rounded-md transition-transform hover:scale-110 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
              >
                <StarIcon
                  className={cn(
                    "size-6 transition-colors",
                    isFilled
                      ? "fill-rating text-rating"
                      : "text-muted-foreground/40 hover:text-rating/60"
                  )}
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </div>

        {userRating && (
          <span className="text-xs sm:text-sm font-medium text-success ml-2">
            {t("placeDetail.thankYouForRating")} ({userRating}/5)
          </span>
        )}
      </div>
    </section>
  )
}
