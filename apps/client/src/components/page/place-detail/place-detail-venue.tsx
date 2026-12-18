import { ClockIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { Place, PriceLevel } from "@repo/contracts"
import { useLanguage, type TranslationKey } from "@/i18n"
import { isOpen24Hours } from "@/lib/place-hours"

const priceLevelKeys: Record<PriceLevel, TranslationKey> = {
  $: "placeDetail.priceBudget",
  $$: "placeDetail.priceModerate",
  $$$: "placeDetail.priceUpscale",
  $$$$: "placeDetail.priceLuxury",
}

export type PlaceDetailVenueProps = {
  place: Place
}

export function PlaceDetailVenue({ place }: PlaceDetailVenueProps) {
  const { t } = useLanguage()

  const show24Hours = isOpen24Hours(place)

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
      <h3 className="text-base font-semibold text-foreground">
        {t("placeDetail.hours")} &amp; {t("placeDetail.priceLevel")}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        {/* Operating Hours */}
        <div className="flex items-start gap-3">
          <ClockIcon className="size-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <span className="font-semibold text-foreground">{t("placeDetail.hours")}</span>
            {show24Hours ? (
              <Badge variant="outline" className="w-fit border-success/30 bg-success/15 text-success font-medium">
                {t("card.open24Hours")}
              </Badge>
            ) : place.hours ? (
              <span className="text-muted-foreground">{place.hours}</span>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>
        </div>

        {/* Price Level */}
        {place.priceLevel && (
          <div className="flex items-start gap-3">
            <span className="flex size-5 items-center justify-center font-bold text-primary shrink-0 mt-0.5">$</span>
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-foreground">{t("placeDetail.priceLevel")}</span>
              <span className="font-medium text-foreground">
                {priceLevelKeys[place.priceLevel]
                  ? t(priceLevelKeys[place.priceLevel])
                  : place.priceLevel}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Tags */}
      {place.tags && place.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/70">
          {place.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
