import { useEffect, useRef, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { ArrowLeftIcon, CheckIcon, Share2Icon, SparklesIcon, XIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { Place } from "@repo/contracts"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"
import { PlaceDetailActions } from "./place-detail-actions"
import { PlaceDetailGallery } from "./place-detail-gallery"
import { PlaceDetailHeader } from "./place-detail-header"
import { PlaceDetailLocation } from "./place-detail-location"
import { PlaceDetailMobileCta } from "./place-detail-mobile-cta"
import { PlaceDetailRating } from "./place-detail-rating"
import { PlaceDetailVenue } from "./place-detail-venue"

export type PlaceDetailPageProps = {
  place: Place
  onBack: () => void
  photos?: string[]
  onViewOnMap?: (place: Place) => void
  onAddToPlan?: (place: Place) => void
  className?: string
}

/**
 * Full Place Detail View (replaces pop-in modal with 2-column desktop layout & sticky mobile CTAs).
 * Complies with the DE Design System and specifications.
 */
export function PlaceDetailPage({
  place,
  onBack,
  photos: customPhotos,
  onViewOnMap,
  onAddToPlan,
  className,
}: PlaceDetailPageProps) {
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [isAddedToPlan, setIsAddedToPlan] = useState(false)
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "failed">("idle")

  const shareResetRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearTimeout(shareResetRef.current)
    }
  }, [])

  const handleShare = async () => {
    try {
      // A missing clipboard API (insecure origin) throws here and counts as a failure.
      await navigator.clipboard.writeText(window.location.href)
      setShareStatus("copied")
    } catch {
      setShareStatus("failed")
    }
    // The clipboard write may settle after the page is gone.
    if (!mountedRef.current) return
    clearTimeout(shareResetRef.current)
    shareResetRef.current = setTimeout(() => setShareStatus("idle"), 2000)
  }

  const handleViewOnMap = () => {
    if (onViewOnMap) {
      onViewOnMap(place)
    } else {
      navigate({ to: "/map", search: { place: place.id } })
    }
  }

  const handleAddToPlan = () => {
    setIsAddedToPlan(true)
    if (onAddToPlan) {
      onAddToPlan(place)
    }
  }

  return (
    <div
      data-slot="place-detail-page"
      className={cn("flex flex-col gap-6 lg:gap-8 pb-20 lg:pb-8", className)}
    >
      {/* 1. Top Navigation Bar */}
      <nav
        aria-label={t("placeDetail.navLabel")}
        className="flex items-center justify-between gap-3 border-b border-border/80 pb-4"
      >
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="gap-2 font-medium text-muted-foreground hover:text-foreground"
          aria-label={t("placeDetail.back")}
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          <span>{t("placeDetail.back")}</span>
        </Button>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-medium">
            {place.category}
          </Badge>

          {place.isPartnered && (
            <Badge
              variant="outline"
              className="border-primary/40 bg-card/90 text-primary font-semibold shadow-xs"
            >
              <SparklesIcon className="size-3 mr-1" aria-hidden="true" />
              {t("card.partnered")}
            </Badge>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="gap-1.5 rounded-full"
            aria-label={t("placeDetail.share")}
          >
            {shareStatus === "copied" ? (
              <>
                <CheckIcon className="size-3.5 text-success" aria-hidden="true" />
                <span aria-hidden="true" className="text-xs text-success">{t("placeDetail.copied")}</span>
              </>
            ) : shareStatus === "failed" ? (
              <>
                <XIcon className="size-3.5 text-destructive" aria-hidden="true" />
                <span aria-hidden="true" className="text-xs text-destructive">{t("placeDetail.copyFailed")}</span>
              </>
            ) : (
              <>
                <Share2Icon className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t("placeDetail.share")}</span>
              </>
            )}
          </Button>
          {/* Outside the button so its name stays "Share" and the change is announced. */}
          <span role="status" aria-live="polite" className="sr-only">
            {shareStatus === "copied"
              ? t("placeDetail.copied")
              : shareStatus === "failed"
                ? t("placeDetail.copyFailed")
                : ""}
          </span>
        </div>
      </nav>

      {/* 2. Desktop 2-Column Layout (7 cols content / 5 cols sticky action card) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: 7 cols */}
        <div className="flex flex-col gap-8 lg:col-span-7">
          {/* Interactive Multi-Photo Gallery */}
          <PlaceDetailGallery place={place} customPhotos={customPhotos} />

          {/* Place Header: Title & Meta */}
          <PlaceDetailHeader place={place} />

          {/* Description Section */}
          {place.description && (
            <section className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
              <h2 className="text-base font-semibold text-foreground">
                {t("placeDetail.about")}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-foreground/90">
                {place.description}
              </p>
            </section>
          )}

          {/* Interactive Rating Widget (5-star mockup with instant feedback) */}
          <PlaceDetailRating />

          {/* Venue Details: Operating Hours, Price, Tags */}
          <PlaceDetailVenue place={place} />

          {/* Location & Map Preview Card */}
          <PlaceDetailLocation place={place} />
        </div>

        {/* Right Column: 5 cols (Desktop Sticky Action Card) */}
        <PlaceDetailActions
          place={place}
          isAddedToPlan={isAddedToPlan}
          onViewOnMap={handleViewOnMap}
          onAddToPlan={handleAddToPlan}
        />
      </div>

      {/* 3. Mobile Elevated Sticky Bottom CTA Bar */}
      <PlaceDetailMobileCta
        isAddedToPlan={isAddedToPlan}
        onViewOnMap={handleViewOnMap}
        onAddToPlan={handleAddToPlan}
      />
    </div>
  )
}
