import { CompassIcon, MapPinIcon } from "lucide-react"

import { GoogleMapsLink } from "@/components/atom/common"
import { Badge } from "@/components/ui/badge"
import type { Place } from "@repo/contracts"
import { useLanguage } from "@/i18n"

export type PlaceDetailLocationProps = {
  place: Place
}

export function PlaceDetailLocation({ place }: PlaceDetailLocationProps) {
  const { t } = useLanguage()

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-foreground">
          {t("placeDetail.location")}
        </h3>
        <Badge variant="outline" className="gap-1 border-primary/30 text-primary text-xs">
          <CompassIcon className="size-3" />
          <span>{t("placeDetail.verifiedVenue")}</span>
        </Badge>
      </div>

      <div className="flex items-start gap-3 pt-1">
        <MapPinIcon className="size-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-1 text-sm">
          <span className="font-semibold text-foreground">
            {place.area}, {place.province}
          </span>
          {place.address && (
            <span className="text-muted-foreground">{place.address}</span>
          )}
          {place.lat != null && place.lng != null && (
            <span className="text-xs text-muted-foreground/80 pt-0.5">
              {t("placeDetail.coordinates")}: {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
            </span>
          )}
        </div>
      </div>

      {/* From lg up the sticky action card has this link instead. */}
      <GoogleMapsLink
        href={place.googleMapsUrl}
        className="h-11 w-full sm:w-auto sm:self-start lg:hidden"
      />
    </section>
  )
}
