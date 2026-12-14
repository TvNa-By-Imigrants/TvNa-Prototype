import { useEffect, useRef, useState, type FormEvent } from "react"
import type { SessionUser } from "@repo/contracts"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"

import {
  Dialog,
  DialogContent,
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
  createPostFormSchema,
  isValidHttpUrl,
  type CreatePostMessages,
} from "@/lib/validations/post"

import {
  addPhotos,
  releasePhotos,
  uploadPhotos,
  type Photo,
} from "./photos"

import { CreatePostFooter } from "./create-post-footer"
import { CreatePostHeader } from "./create-post-header"
import { CreatePostLocationField } from "./create-post-location-field"
import { CreatePostPhotoField } from "./create-post-photo-field"

/** Re-exported for backward compatibility and test convenience. */
export const isValidUrl = isValidHttpUrl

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

  const handleCancel = () => {
    onOpenChange(false)
  }

  const handleLocationNameChange = (value: string) => {
    setLocationName(value)
    if (error) setError(null)
  }

  const handleLocationUrlChange = (value: string) => {
    setLocationUrl(value)
    if (error) setError(null)
  }

  const handleRemoveLocation = () => {
    setLocationName("")
    setLocationUrl("")
    setLocationOpen(false)
    setError(null)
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
          <CreatePostHeader user={user} />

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
              <CreatePostPhotoField
                photos={photos}
                onPickFiles={pickPhotos}
                onRemovePhoto={removePhoto}
              />
            ) : null}

            <CreatePostLocationField
              open={locationOpen}
              name={locationName}
              url={locationUrl}
              onNameChange={handleLocationNameChange}
              onUrlChange={handleLocationUrlChange}
              onRemove={handleRemoveLocation}
            />

            <FieldError className={isKm ? "leading-relaxed" : undefined}>{shownError}</FieldError>
          </div>

          <CreatePostFooter
            photosOpen={photosOpen}
            locationOpen={locationOpen}
            bodyLength={body.length}
            canSubmit={canSubmit}
            submitting={submitting}
            onOpenPhotos={() => setPhotosOpen(true)}
            onToggleLocation={() => setLocationOpen((prev) => !prev)}
            onCancel={handleCancel}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}
