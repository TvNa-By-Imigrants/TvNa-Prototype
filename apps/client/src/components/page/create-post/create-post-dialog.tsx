import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import type { SessionUser } from "@repo/contracts"
import { ImageIcon, LoaderIcon, MapPinIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  dialogSheetClass,
} from "@/components/ui/dialog"
import { Field, FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/i18n"
import { fetchPlaces } from "@/lib/places-api"
import { cn } from "@/lib/utils"

import { PHOTO_LIMIT, PHOTO_TYPES, addPhotos, releasePhotos, type Photo } from "./photos"

const BODY_LIMIT = 500
/** The counter stays hidden until the caption is close to the limit. */
const COUNTER_FROM = 350
const PLACES_LIMIT = 100
const KHMER_DIGITS = ["០", "១", "២", "៣", "៤", "៥", "៦", "៧", "៨", "៩"]

/** Khmer digits, so a km count reads in the same script as its ៥០០ limit. */
function toKhmerDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => KHMER_DIGITS[Number(digit)])
}

export type CreatePostInput = {
  body: string
  photos: Photo[]
  location: string | null
}

export type CreatePostDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: SessionUser
  onPublished?: (input: CreatePostInput) => void
}

export function CreatePostDialog({
  open,
  onOpenChange,
  user,
  onPublished,
}: CreatePostDialogProps) {
  const { language, t } = useLanguage()
  const isKm = language === "km"

  const [body, setBody] = useState("")
  const [photos, setPhotos] = useState<Photo[]>([])
  const [photosOpen, setPhotosOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [location, setLocation] = useState<string | null>(null)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationQuery, setLocationQuery] = useState("")

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Tracks every URL handed to the input, so closing or unmounting revokes all
  // of them and not just the photos still on screen.
  const photosRef = useRef<Photo[]>([])
  photosRef.current = photos

  const placesQuery = useQuery({
    queryKey: ["places", { limit: PLACES_LIMIT }],
    queryFn: () => fetchPlaces({ limit: PLACES_LIMIT }),
    enabled: open && locationOpen,
  })

  // Fresh draft on every open — a stale caption from last time is a bug.
  useEffect(() => {
    if (!open) return
    setBody("")
    setPhotos((current) => {
      releasePhotos(current)
      return []
    })
    setPhotosOpen(false)
    setError(null)
    setSubmitting(false)
    setLocation(null)
    setLocationOpen(false)
    setLocationQuery("")
  }, [open])

  useEffect(() => () => releasePhotos(photosRef.current), [])

  const tooLong = body.length > BODY_LIMIT
  const isEmpty = body.trim().length === 0 && photos.length === 0
  const canSubmit = !submitting && !isEmpty && !tooLong
  /** Derived, not stored: explains the disabled button on every render. */
  const shownError = error ?? (tooLong ? t("createPost.errTooLong") : null)

  const matches = useMemo(() => {
    const places = placesQuery.data?.items ?? []
    const query = locationQuery.trim().toLowerCase()
    if (!query) return places
    return places.filter((place) =>
      [place.name, place.nameKm, place.area].some((value) =>
        value?.toLowerCase().includes(query),
      ),
    )
  }, [placesQuery.data, locationQuery])

  const pickPhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return
    setPhotosOpen(true)
    const result = addPhotos(photos, Array.from(files))
    setPhotos(result.photos)
    setError(
      result.error === "unsupported"
        ? t("createPost.unsupported")
        : result.error === "too-many"
          ? t("createPost.tooMany")
          : null,
    )
  }

  const removePhoto = (id: string) => {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id)
      if (target?.objectUrl) URL.revokeObjectURL(target.src)
      return current.filter((photo) => photo.id !== id)
    })
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Defence in depth: the button is already disabled when this is false.
    if (!canSubmit) return

    setSubmitting(true)
    onPublished?.({ body: body.trim(), photos, location })
    // No upload endpoint yet: show the result and drop the draft.
    toast.success(t("createPost.published"), { description: t("createPost.publishedBody") })
    setSubmitting(false)
    onOpenChange(false)
  }

  const pickFirstMatch = () => {
    const first = matches[0]
    if (!first) return
    setLocation(first.name)
    setLocationOpen(false)
    setLocationQuery("")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex flex-col gap-0 p-0",
          dialogSheetClass,
          "sm:max-h-[85dvh] sm:max-w-[560px]",
        )}
        initialFocus={textareaRef}
      >
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <header className="flex items-center gap-3 p-4 pr-12 sm:p-6 sm:pr-14">
            <Avatar name={user.name} image={user.image} />
            <div className="flex min-w-0 flex-col">
              <DialogTitle className="text-base">{t("createPost.title")}</DialogTitle>
              <span
                className={cn(
                  "w-fit rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground",
                  isKm ? "text-sm" : "text-xs",
                )}
              >
                {t("createPost.audience")}
              </span>
            </div>
          </header>

          <div
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3 sm:px-6"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              // Without preventDefault the browser navigates to the dropped
              // image and the draft is gone, so this handler owns the drop.
              event.preventDefault()
              pickPhotos(event.dataTransfer?.files ?? null)
            }}
          >
            <Field data-invalid={!!shownError}>
              <textarea
                ref={textareaRef}
                aria-label={t("createPost.bodyLabel")}
                placeholder={t("createPost.bodyPlaceholder")}
                value={body}
                rows={4}
                onChange={(event) => {
                  setBody(event.target.value)
                  if (error) setError(null)
                }}
                className={cn(
                  "w-full resize-none border-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-0",
                  isKm && "leading-relaxed",
                )}
              />
            </Field>

            {photosOpen ? (
              <div
                className={cn(
                  "rounded-xl border p-2 transition-colors",
                  photos.length === 0 ? "border-dashed border-input" : "border-transparent",
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={PHOTO_TYPES.join(",")}
                  tabIndex={-1}
                  aria-label={t("createPost.photoInput")}
                  className="hidden"
                  onChange={(event) => {
                    pickPhotos(event.target.files)
                    // Reset so the same file can be picked again.
                    event.target.value = ""
                  }}
                />
                {photos.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center gap-1 rounded-lg px-4 py-6 text-center transition-colors hover:bg-muted/50"
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      <ImageIcon aria-hidden="true" className="size-5" />
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {t("createPost.photoZoneTitle")}
                    </span>
                    <span
                      className={cn(
                        "text-muted-foreground",
                        isKm ? "text-sm" : "text-xs",
                      )}
                    >
                      {t("createPost.photoZoneHint")}
                    </span>
                  </button>
                ) : (
                  <div
                    className={cn(
                      photos.length === 1 ? "flex flex-col" : "grid grid-cols-2 gap-2",
                    )}
                  >
                    {photos.map((photo) => (
                      <div
                        key={photo.id}
                        className="relative overflow-hidden rounded-lg bg-muted"
                      >
                        <img
                          src={photo.src}
                          alt=""
                          className={cn(
                            "w-full object-cover",
                            photos.length === 1 ? "max-h-72" : "aspect-square",
                          )}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon-xs"
                          aria-label={t("createPost.removePhoto")}
                          onClick={() => removePhoto(photo.id)}
                          className="absolute right-2 top-2"
                        >
                          <XIcon />
                        </Button>
                      </div>
                    ))}
                    {photos.length < PHOTO_LIMIT ? (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={cn(
                          "flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input text-muted-foreground transition-colors hover:bg-muted/50",
                          isKm ? "text-sm" : "text-xs",
                        )}
                      >
                        <ImageIcon aria-hidden="true" className="size-4" />
                        {t("createPost.photoAddMore")}
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}

            {locationOpen ? (
              <div className="flex flex-col gap-2">
                <Input
                  autoFocus
                  value={locationQuery}
                  placeholder={t("createPost.locationSearch")}
                  aria-label={t("createPost.locationSearch")}
                  className="h-11"
                  onChange={(event) => setLocationQuery(event.target.value)}
                  onKeyDown={(event) => {
                    // The search sits inside the post form: Enter must pick a
                    // place, never publish the post.
                    if (event.key !== "Enter") return
                    event.preventDefault()
                    pickFirstMatch()
                  }}
                />
                <ul className="max-h-40 overflow-y-auto">
                  {placesQuery.isLoading ? (
                    <li className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
                      <LoaderIcon aria-hidden="true" className="size-4 animate-spin" />
                      {t("createPost.locationSearch")}
                    </li>
                  ) : matches.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-muted-foreground">
                      {t("createPost.locationEmpty")}
                    </li>
                  ) : (
                    matches.map((place) => (
                      <li key={place.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setLocation(place.name)
                            setLocationOpen(false)
                            setLocationQuery("")
                          }}
                          className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted/60"
                        >
                          <span className="text-sm text-foreground">{place.name}</span>
                          <span
                            className={cn(
                              "text-muted-foreground",
                              isKm ? "text-sm" : "text-xs",
                            )}
                          >
                            {place.area}
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            ) : null}

            {location ? (
              <div className="w-fit">
                <span
                  className={cn(
                    "flex items-center gap-1 rounded-full bg-secondary py-1 pl-2.5 pr-1 text-secondary-foreground",
                    isKm ? "text-sm" : "text-xs",
                  )}
                >
                  <MapPinIcon aria-hidden="true" className="size-3.5" />
                  {location}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("createPost.removeLocation")}
                    onClick={() => {
                      setLocation(null)
                      setError(null)
                    }}
                  >
                    <XIcon />
                  </Button>
                </span>
              </div>
            ) : null}

            <FieldError className={isKm ? "leading-relaxed" : undefined}>{shownError}</FieldError>
          </div>

          <footer className="flex items-center gap-1 border-t border-border p-3 sm:px-4">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("createPost.photoButton")}
              aria-pressed={photosOpen}
              onClick={() => setPhotosOpen(true)}
            >
              <ImageIcon />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("createPost.locationButton")}
              aria-pressed={locationOpen}
              onClick={() => setLocationOpen((prev) => !prev)}
            >
              <MapPinIcon />
            </Button>

            <span className="flex-1" />

            {body.length > COUNTER_FROM ? (
              <span
                className={cn(
                  "text-xs tabular-nums",
                  tooLong ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {t("createPost.bodyCount").replace(
                  "{count}",
                  isKm ? toKhmerDigits(body.length) : String(body.length),
                )}
              </span>
            ) : null}

            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("createPost.cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {submitting ? t("createPost.submitting") : t("createPost.submit")}
            </Button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Avatar({ name, image }: { name: string; image?: string | null }) {
  if (image) {
    return (
      <img
        src={image}
        alt=""
        className="size-9 shrink-0 rounded-full object-cover ring-1 ring-border"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground"
    >
      {name.charAt(0)}
    </span>
  )
}
