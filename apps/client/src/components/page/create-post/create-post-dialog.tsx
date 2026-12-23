import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import type { SessionUser } from "@repo/contracts"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"

import {
  Dialog,
  DialogContent,
  dialogSheetClass,
} from "@/components/ui/dialog"
import { FieldError, FieldSet } from "@/components/ui/field"
import { useLanguage } from "@/i18n"
import { isAbortError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { uploadImage } from "@/lib/cloudinary-upload"
import { errorMessageKey } from "@/lib/error-message"
import { isUnauthorizedError } from "@/lib/is-unauthorized"
import { createPost } from "@/lib/posts-api"
import { cn } from "@/lib/utils"
import { feedKeys } from "@/features/feed"
import {
  createPostFormSchema,
  isValidHttpUrl,
  type CreatePostMessages,
} from "@/lib/validations/post"

import {
  PHOTO_UPLOAD_CONCURRENCY,
  addPhotos,
  releasePhotos,
  type Photo,
  type PhotoUploadState,
} from "./photos"

import { CreatePostCaption } from "./create-post-caption"
import { CreatePostFooter } from "./create-post-footer"
import { CreatePostHeader } from "./create-post-header"
import { CreatePostLocationField } from "./create-post-location-field"
import { CreatePostPhotoField } from "./create-post-photo-field"

/** Re-exported for backward compatibility and test convenience. */
export const isValidUrl = isValidHttpUrl

export type CreatePostDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: SessionUser
}

export function CreatePostDialog({
  open,
  onOpenChange,
  user,
}: CreatePostDialogProps) {
  const { language, t } = useLanguage()
  const isKm = language === "km"
  const queryClient = useQueryClient()

  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [photos, setPhotos] = useState<Photo[]>([])
  const [photosOpen, setPhotosOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [photoUploads, setPhotoUploads] = useState<Record<string, PhotoUploadState>>({})
  const [submitting, setSubmitting] = useState(false)

  const [locationName, setLocationName] = useState("")
  const [locationUrl, setLocationUrl] = useState("")
  const [locationOpen, setLocationOpen] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  // Tracks every URL handed to the input, so closing or unmounting revokes all
  // of them and not just the photos still on screen.
  const photosRef = useRef<Photo[]>([])
  photosRef.current = photos
  const photoUploadsRef = useRef<Record<string, PhotoUploadState>>({})
  const uploadControllersRef = useRef(new Map<string, AbortController>())
  const submissionControllerRef = useRef<AbortController | null>(null)

  const cancelActiveUploads = useCallback(() => {
    submissionControllerRef.current?.abort()
    submissionControllerRef.current = null
    for (const controller of uploadControllersRef.current.values()) {
      controller.abort()
    }
    uploadControllersRef.current.clear()
  }, [])

  const updatePhotoUpload = (id: string, state: PhotoUploadState) => {
    const next = { ...photoUploadsRef.current, [id]: state }
    photoUploadsRef.current = next
    setPhotoUploads(next)
  }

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
    setUploadError(null)
    setSubmitting(false)
    photoUploadsRef.current = {}
    setPhotoUploads({})
    setLocationName("")
    setLocationUrl("")
    setLocationOpen(false)
    cancelActiveUploads()
  }, [open, cancelActiveUploads])

  useEffect(() => {
    if (!open) cancelActiveUploads()
  }, [open, cancelActiveUploads])

  useEffect(
    () => () => {
      cancelActiveUploads()
      releasePhotos(photosRef.current)
    },
    [cancelActiveUploads],
  )

  const messages: CreatePostMessages = useMemo(
    () => ({
      bodyTooLong: t("createPost.errTooLong"),
      emptyPost: t("createPost.errEmptyBody"),
      invalidUrl: t("createPost.errInvalidUrl"),
      locationNameRequired: t("createPost.errLocationNameRequired"),
      titleTooLong: t("createPost.errTitleTooLong"),
      tooManyPhotos: t("createPost.tooMany"),
    }),
    [t],
  )
  const schema = useMemo(() => createPostFormSchema(messages), [messages])

  const trimmedName = locationName.trim()
  const trimmedUrl = locationUrl.trim()

  const validationResult = schema.safeParse({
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

  const shownError = error ?? uploadError ?? validationIssue?.message ?? null

  const pickPhotos = (files: FileList | null) => {
    // The form is locked while submitting, but a drop still reaches its container.
    if (submitting || !files || files.length === 0) return
    setPhotosOpen(true)
    const result = addPhotos(photos, Array.from(files))
    setPhotos(result.photos)
    setUploadError(null)
    setError(
      result.error === "unsupported"
        ? t("createPost.unsupported")
        : result.error === "too-many"
          ? t("createPost.tooMany")
          : null,
    )
  }

  const removePhoto = (id: string) => {
    uploadControllersRef.current.get(id)?.abort()
    uploadControllersRef.current.delete(id)
    const nextUploads = { ...photoUploadsRef.current }
    delete nextUploads[id]
    photoUploadsRef.current = nextUploads
    setPhotoUploads(nextUploads)
    const target = photosRef.current.find((photo) => photo.id === id)
    if (target?.objectUrl) URL.revokeObjectURL(target.src)
    const nextPhotos = photosRef.current.filter((photo) => photo.id !== id)
    photosRef.current = nextPhotos
    setPhotos(nextPhotos)
    setError(null)
    setUploadError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Defence in depth: the button is already disabled when this is false.
    if (!canSubmit || !validationResult.success) return
    // Parsed during the render that enabled the button.
    const { data } = validationResult

    const submissionController = new AbortController()
    submissionControllerRef.current = submissionController
    const isCurrentSubmission = () =>
      submissionControllerRef.current === submissionController &&
      !submissionController.signal.aborted

    setSubmitting(true)
    setError(null)
    setUploadError(null)
    try {
      const results = new Map<string, { secureUrl: string; uploadReceipt: string }>()
      const failures: unknown[] = []
      const queue = data.photos.slice()
      let nextIndex = 0

      const workers = Array.from(
        { length: Math.min(PHOTO_UPLOAD_CONCURRENCY, queue.length) },
        async () => {
          while (nextIndex < queue.length) {
            if (!isCurrentSubmission()) break
            const photo = queue[nextIndex]
            nextIndex += 1
            if (!photo) break
            if (!photosRef.current.some((item) => item.id === photo.id)) continue

            const previous = photoUploadsRef.current[photo.id]
            if (
              previous?.status === "verified" &&
              previous.secureUrl &&
              previous.uploadReceipt
            ) {
              results.set(photo.id, {
                secureUrl: previous.secureUrl,
                uploadReceipt: previous.uploadReceipt,
              })
              continue
            }

            if (!photo.file) {
              failures.push(new Error("Missing photo file"))
              updatePhotoUpload(photo.id, {
                status: "failed",
                uploadReceipt: previous?.uploadReceipt,
              })
              continue
            }

            const controller = new AbortController()
            const abortPhoto = () => controller.abort()
            if (submissionController.signal.aborted) controller.abort()
            else {
              submissionController.signal.addEventListener("abort", abortPhoto, {
                once: true,
              })
            }
            uploadControllersRef.current.set(photo.id, controller)
            updatePhotoUpload(photo.id, {
              status: "uploading",
              uploadReceipt: previous?.uploadReceipt,
            })
            try {
              const uploaded = await uploadImage(photo.file, "post", {
                signal: controller.signal,
                existingReceipt: previous?.uploadReceipt,
              })
              if (!isCurrentSubmission()) continue
              results.set(photo.id, uploaded)
              updatePhotoUpload(photo.id, { status: "verified", ...uploaded })
            } catch (err: unknown) {
              if (!isCurrentSubmission()) continue
              const receipt =
                err &&
                typeof err === "object" &&
                "uploadReceipt" in err &&
                typeof (err as { uploadReceipt?: unknown }).uploadReceipt === "string"
                  ? (err as { uploadReceipt: string }).uploadReceipt
                  : previous?.uploadReceipt
              if (isAbortError(err)) {
                if (photosRef.current.some((item) => item.id === photo.id)) {
                  updatePhotoUpload(photo.id, { status: "cancelled", uploadReceipt: receipt })
                }
              } else {
                failures.push(err)
                updatePhotoUpload(photo.id, { status: "failed", uploadReceipt: receipt })
              }
            } finally {
              submissionController.signal.removeEventListener("abort", abortPhoto)
              if (uploadControllersRef.current.get(photo.id) === controller) {
                uploadControllersRef.current.delete(photo.id)
              }
            }
          }
        },
      )

      await Promise.all(workers)
      if (!isCurrentSubmission()) return

      const currentPhotos = photosRef.current
      const allVerified = currentPhotos.every((photo) => results.has(photo.id))
      if (!allVerified) {
        const unauthorized = failures.find(isUnauthorizedError)
        if (unauthorized) throw unauthorized
        if (failures.length > 0) {
          const key = errorMessageKey(failures[0])
          setUploadError(key ? t(key) : t("errors.uploadFailed"))
        }
        return
      }
      if (currentPhotos.length === 0 && !data.body.trim() && !data.title?.trim()) {
        return
      }

      const ordered = currentPhotos.map((photo) => results.get(photo.id)!)
      const uploadedPhotoUrls = ordered.map((upload) => upload.secureUrl)

      await createPost({
        title: data.title || undefined,
        body: data.body.trim(),
        description: data.body.trim(),
        photos: uploadedPhotoUrls,
        photoUploadReceipts: ordered.map((upload) => upload.uploadReceipt),
        image: uploadedPhotoUrls[0] ?? "",
        location: data.location || null,
        locationUrl: data.locationUrl || null,
      })

      await queryClient.invalidateQueries({ queryKey: feedKeys.communityPostsAll })
      toast.success(t("createPost.published"), { description: t("createPost.publishedBody") })
      onOpenChange(false)
    } catch (err: unknown) {
      if (isUnauthorizedError(err)) {
        openAuthDialog("login")
      } else if (!isAbortError(err)) {
        toast.error(t("createPost.errPublishFailed"))
      }
    } finally {
      if (submissionControllerRef.current === submissionController) {
        submissionControllerRef.current = null
        setSubmitting(false)
        uploadControllersRef.current.clear()
      }
    }
  }

  const handleTitleChange = (value: string) => {
    setTitle(value)
    if (error) setError(null)
  }

  const handleBodyChange = (value: string) => {
    setBody(value)
    if (error) setError(null)
  }

  const handleCancel = () => {
    cancelActiveUploads()
    onOpenChange(false)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) cancelActiveUploads()
    onOpenChange(next)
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
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
            className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 sm:px-6"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              // Without preventDefault the browser navigates to the dropped
              // image and the draft is gone, so this handler owns the drop.
              event.preventDefault()
              pickPhotos(event.dataTransfer?.files ?? null)
            }}
          >
            {/* Submit publishes the draft as it was, so it can't change meanwhile. */}
            <FieldSet disabled={submitting} className="min-w-0 gap-3">
              <CreatePostCaption
                title={title}
                body={body}
                invalid={!!shownError}
                textareaRef={textareaRef}
                onTitleChange={handleTitleChange}
                onBodyChange={handleBodyChange}
              />

              {photosOpen ? (
                <CreatePostPhotoField
                  photos={photos}
                  uploads={photoUploads}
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
            </FieldSet>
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
