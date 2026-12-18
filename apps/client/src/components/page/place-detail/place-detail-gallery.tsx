import { useMemo, useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Button } from "@/components/ui/button"
import type { Place } from "@repo/contracts"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type PlaceDetailGalleryProps = {
  place: Place
  customPhotos?: string[]
}

export function PlaceDetailGallery({
  place,
  customPhotos,
}: PlaceDetailGalleryProps) {
  const { t } = useLanguage()

  const [activePhotoIndex, setActivePhotoIndex] = useState(0)

  // Use place image plus custom photos if provided
  const photos = useMemo(() => {
    if (customPhotos && customPhotos.length > 0) return customPhotos
    return [place.image]
  }, [place.image, customPhotos])

  const hasMultiplePhotos = photos.length > 1

  const handlePrevPhoto = () => {
    setActivePhotoIndex((prev) => (prev === 0 ? photos.length - 1 : prev - 1))
  }

  const handleNextPhoto = () => {
    setActivePhotoIndex((prev) => (prev === photos.length - 1 ? 0 : prev + 1))
  }

  return (
    <section
      aria-label={t("placeDetail.photos")}
      className="flex flex-col gap-3"
    >
      {/* 16:9 Hero Preview */}
      <div className="group relative overflow-hidden rounded-2xl border border-border bg-muted shadow-xs select-none">
        <AspectRatio ratio={16 / 9} className="overflow-hidden">
          <img
            src={photos[activePhotoIndex]}
            alt={t("placeDetail.photoAlt")
              .replace("{name}", place.name)
              .replace("{index}", String(activePhotoIndex + 1))}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </AspectRatio>

        {/* Hover Chevrons Navigation */}
        {hasMultiplePhotos && (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handlePrevPhoto}
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 text-foreground shadow-md backdrop-blur-xs hover:bg-background"
              aria-label={t("placeDetail.prevPhoto")}
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleNextPhoto}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 text-foreground shadow-md backdrop-blur-xs hover:bg-background"
              aria-label={t("placeDetail.nextPhoto")}
            >
              <ChevronRightIcon className="size-4" />
            </Button>

            {/* Photo Counter Badge */}
            <div
              data-slot="photo-counter"
              className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs"
            >
              {t("placeDetail.photoCount")
                .replace("{current}", String(activePhotoIndex + 1))
                .replace("{total}", String(photos.length))}
            </div>
          </>
        )}
      </div>

      {/* Clickable Thumbnail Strip */}
      {hasMultiplePhotos && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {photos.map((photo, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActivePhotoIndex(idx)}
              aria-label={t("placeDetail.selectPhoto").replace("{index}", String(idx + 1))}
              className={cn(
                "relative aspect-16/9 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                idx === activePhotoIndex
                  ? "border-primary ring-2 ring-primary/20 scale-105"
                  : "border-border/80 opacity-70 hover:opacity-100"
              )}
            >
              <img
                src={photo}
                alt={t("placeDetail.thumbnailAlt").replace("{index}", String(idx + 1))}
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
