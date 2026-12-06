import { useEffect, useRef, useState, type FormEvent } from "react"
import type { SessionUser } from "@repo/contracts"
import { ImageIcon, MapPinIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"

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
import { ApiRequestError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { createPost } from "@/lib/posts-api"
import { cn } from "@/lib/utils"
import { feedKeys } from "@/features/feed"
import {
  BODY_MAX_LENGTH,
  createPostFormSchema,
  isValidHttpUrl,
  type CreatePostMessages,
} from "@/lib/validations/post"

import {
  PHOTO_LIMIT,
  PHOTO_TYPES,
  addPhotos,
  releasePhotos,
  uploadPhotos,
  type Photo,
} from "./photos"

/** Re-exported for backward compatibility and test convenience. */
export const isValidUrl = isValidHttpUrl

/** The counter stays hidden until the caption is close to the limit. */
const COUNTER_FROM = 350
const KHMER_DIGITS = ["០", "១", "២", "៣", "៤", "៥", "៦", "៧", "៨", "៩"]

/** Khmer digits, so a km count reads in the same script as its ៥០០ limit. */
function toKhmerDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => KHMER_DIGITS[Number(digit)])
}

export type CreatePostInput = {
  title?: string
  body: string
  photos: Photo[]
  location: string | null
  locationUrl?: string | null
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
  const queryClient = useQueryClient()

  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [photos, setPhotos] = useState<Photo[]>([])
  const [photosOpen, setPhotosOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [locationName, setLocationName] = useState("")
  const [locationUrl, setLocationUrl] = useState("")
  const [locationOpen, setLocationOpen] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Tracks every URL handed to the input, so closing or unmounting revokes all
  // of them and not just the photos still on screen.
  const photosRef = useRef<Photo[]>([])
  photosRef.current = photos

  // Fresh draft on every open — a stale caption from last time is a bug.
  useEffect(() => {
    if (!open) return
    setTitle("")
    setBody("")
    setPhotos((current) => {
      releasePhotos(current)
      return []
    })
    setPhotosOpen(false)
    setError(null)
    setSubmitting(false)
    setLocationName("")
    setLocationUrl("")
    setLocationOpen(false)
  }, [open])

  useEffect(() => () => releasePhotos(photosRef.current), [])

  const messages: CreatePostMessages = {
    bodyTooLong: t("createPost.errTooLong"),
    emptyPost: t("createPost.errEmptyBody"),
    invalidUrl: t("createPost.errInvalidUrl"),
    locationNameRequired: t("createPost.errLocationNameRequired"),
    tooManyPhotos: t("createPost.tooMany"),
  }

  const trimmedName = locationName.trim()
  const trimmedUrl = locationUrl.trim()

  const validationResult = createPostFormSchema(messages).safeParse({
    title,
    body,
    photos,
    location: trimmedName || null,
    locationUrl: trimmedUrl || null,
  })

  const canSubmit = !submitting && validationResult.success && !error

  // Identify specific error to show (ignoring the empty-post error while drafting)
  const validationIssue = validationResult.success
    ? null
    : validationResult.error.issues.find(
        (issue) => issue.message !== messages.emptyPost,
      )

  const shownError = error ?? validationIssue?.message ?? null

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
          : result.error === "too-large"
            ? t("createPost.tooLarge")
            : null,
    )
  }

  const removePhoto = (id: string) => {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id)
      if (target?.objectUrl) URL.revokeObjectURL(target.src)
      return current.filter((photo) => photo.id !== id)
    })
    setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Defence in depth: the button is already disabled when this is false.
    if (!canSubmit) return

    const parsed = createPostFormSchema(messages).safeParse({
      title,
      body,
      photos,
      location: trimmedName || null,
      locationUrl: trimmedUrl || null,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null)
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      // Process / upload media to data URLs before publishing.
      const uploadedPhotoUrls = await uploadPhotos(parsed.data.photos)

      await createPost({
        title: parsed.data.title || undefined,
        body: parsed.data.body.trim(),
        description: parsed.data.body.trim(),
        photos: uploadedPhotoUrls,
        image: uploadedPhotoUrls[0] ?? "",
        location: parsed.data.location || null,
        locationUrl: parsed.data.locationUrl || null,
      })

      onPublished?.({
        title: parsed.data.title || undefined,
        body: parsed.data.body.trim(),
        photos: parsed.data.photos,
        location: parsed.data.location || null,
        locationUrl: parsed.data.locationUrl || null,
      })

      await queryClient.invalidateQueries({ queryKey: feedKeys.communityPostsAll })
      toast.success(t("createPost.published"), { description: t("createPost.publishedBody") })
      onOpenChange(false)
    } catch (err: unknown) {
      if (
        err instanceof ApiRequestError &&
        (err.statusCode === 401 || err.code === "UNAUTHORIZED")
      ) {
        openAuthDialog("login")
      } else {
        toast.error(t("createPost.errPublishFailed"))
      }
    } finally {
      setSubmitting(false)
    }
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
            <Input
              value={title}
              placeholder={t("createPost.titlePlaceholder")}
              aria-label={t("createPost.titleLabel")}
              onChange={(event) => {
                setTitle(event.target.value)
                if (error) setError(null)
              }}
              className="border-0 bg-transparent px-0 text-base font-semibold text-foreground placeholder:text-muted-foreground focus-visible:ring-0"
            />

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
              <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <MapPinIcon aria-hidden="true" className="size-3.5 text-primary" />
                    {t("createPost.locationButton")}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("createPost.removeLocation")}
                    onClick={() => {
                      setLocationName("")
                      setLocationUrl("")
                      setLocationOpen(false)
                      setError(null)
                    }}
                  >
                    <XIcon className="size-3.5" />
                  </Button>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={locationName}
                    placeholder={t("createPost.locationNamePlaceholder")}
                    aria-label={t("createPost.locationNameLabel")}
                    className="h-10 text-sm"
                    onChange={(event) => {
                      setLocationName(event.target.value)
                      if (error) setError(null)
                    }}
                  />
                  <Input
                    value={locationUrl}
                    placeholder={t("createPost.locationUrlPlaceholder")}
                    aria-label={t("createPost.locationUrlLabel")}
                    className="h-10 text-sm"
                    onChange={(event) => {
                      setLocationUrl(event.target.value)
                      if (error) setError(null)
                    }}
                  />
                </div>
              </div>
            ) : null}

            {trimmedName && !locationOpen ? (
              <div className="w-fit">
                <span
                  className={cn(
                    "flex items-center gap-1.5 rounded-full bg-secondary py-1 pl-2.5 pr-1 text-secondary-foreground",
                    isKm ? "text-sm" : "text-xs",
                  )}
                >
                  <MapPinIcon aria-hidden="true" className="size-3.5 text-primary" />
                  <span>{trimmedName}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("createPost.removeLocation")}
                    onClick={() => {
                      setLocationName("")
                      setLocationUrl("")
                      setError(null)
                    }}
                  >
                    <XIcon className="size-3" />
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
                  body.length > BODY_MAX_LENGTH ? "text-destructive" : "text-muted-foreground",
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
