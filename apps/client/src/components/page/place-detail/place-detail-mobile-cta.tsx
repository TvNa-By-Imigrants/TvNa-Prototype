import { CalendarPlusIcon, CheckCircle2Icon, NavigationIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { Place } from "@repo/contracts"
import { useLanguage } from "@/i18n"

export type PlaceDetailMobileCtaProps = {
  place: Place
  isAddedToPlan: boolean
  onViewOnMap: () => void
  onAddToPlan: () => void
}

export function PlaceDetailMobileCta({
  isAddedToPlan,
  onViewOnMap,
  onAddToPlan,
}: PlaceDetailMobileCtaProps) {
  const { t } = useLanguage()

  return (
    <div
      data-slot="mobile-cta-bar"
      className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-3 border-t border-border bg-card/95 p-4 backdrop-blur-md lg:hidden pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl"
    >
      <Button
        variant="outline"
        size="default"
        onClick={onViewOnMap}
        className="flex-1 gap-2 font-medium"
        aria-label={t("placeDetail.viewOnMap")}
      >
        <NavigationIcon className="size-4 text-primary" aria-hidden="true" />
        <span>{t("placeDetail.viewOnMap")}</span>
      </Button>

      <Button
        size="default"
        variant={isAddedToPlan ? "secondary" : "default"}
        onClick={onAddToPlan}
        className="flex-1 gap-2 font-medium"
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
    </div>
  )
}
