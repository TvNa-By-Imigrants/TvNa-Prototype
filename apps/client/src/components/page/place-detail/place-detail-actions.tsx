import {
  CalendarPlusIcon,
  CheckCircle2Icon,
  NavigationIcon,
  StarIcon,
} from "lucide-react"

import { GoogleMapsLink } from "@/components/atom/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { Place } from "@repo/contracts"
import { useLanguage } from "@/i18n"

export type PlaceDetailActionsProps = {
  place: Place
  isAddedToPlan: boolean
  onViewOnMap: () => void
  onAddToPlan: () => void
}

export function PlaceDetailActions({
  place,
  isAddedToPlan,
  onViewOnMap,
  onAddToPlan,
}: PlaceDetailActionsProps) {
  const { t } = useLanguage()

  return (
    <aside className="hidden lg:block lg:col-span-5">
      <Card className="sticky top-24 flex flex-col gap-5 p-6 shadow-sm">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {place.category}
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {place.name}
          </h2>
          {place.nameKm && (
            <p className="text-sm font-medium text-muted-foreground">{place.nameKm}</p>
          )}
        </div>

        <div className="flex items-center justify-between border-y border-border/80 py-3 text-sm">
          <div className="flex items-center gap-1.5 font-semibold text-foreground">
            <StarIcon className="size-4 fill-rating text-rating" aria-hidden="true" />
            <span>{place.rating != null ? place.rating.toFixed(1) : "-"}</span>
          </div>
          {place.priceLevel && (
            <span className="font-bold text-primary">{place.priceLevel}</span>
          )}
          <span className="text-muted-foreground">{place.area}</span>
        </div>

        {/* Desktop Action Buttons */}
        <div className="flex flex-col gap-3 pt-2">
          <Button
            size="lg"
            variant={isAddedToPlan ? "secondary" : "default"}
            onClick={onAddToPlan}
            className="w-full gap-2 font-semibold"
            aria-label={t("placeDetail.addToPlan")}
          >
            {isAddedToPlan ? (
              <>
                <CheckCircle2Icon className="size-4 text-success" aria-hidden="true" />
                <span>{t("placeDetail.addedToPlan")}</span>
              </>
            ) : (
              <>
                <CalendarPlusIcon className="size-4" aria-hidden="true" />
                <span>{t("placeDetail.addToPlan")}</span>
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="lg"
            onClick={onViewOnMap}
            className="w-full gap-2 font-semibold"
            aria-label={t("placeDetail.viewOnMap")}
          >
            <NavigationIcon className="size-4 text-primary" aria-hidden="true" />
            <span>{t("placeDetail.viewOnMap")}</span>
          </Button>

          <GoogleMapsLink href={place.googleMapsUrl} className="w-full" />
        </div>
      </Card>
    </aside>
  )
}
