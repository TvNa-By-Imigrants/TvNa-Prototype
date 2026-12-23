import { useRef } from "react"
import { ImageIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

import {
  PHOTO_LIMIT,
  PHOTO_TYPES,
  type Photo,
  type PhotoUploadState,
} from "./photos"

export type CreatePostPhotoFieldProps = {
  photos: Photo[]
  uploads?: Record<string, PhotoUploadState>
  onPickFiles: (files: FileList | null) => void
  onRemovePhoto: (id: string) => void
}

export function CreatePostPhotoField({
  photos,
  uploads = {},
  onPickFiles,
  onRemovePhoto,
}: CreatePostPhotoFieldProps) {
  const { language, t } = useLanguage()
  const isKm = language === "km"
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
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
          onPickFiles(event.target.files)
          // Reset so the same file can be picked again.
          event.target.value = ""
        }}
      />
      {photos.length === 0 ? (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full flex-col items-center gap-1 rounded-lg px-4 py-6 text-center transition-colors hover:bg-muted/50 disabled:pointer-events-none disabled:opacity-50"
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
          {photos.map((photo) => {
            const upload = uploads[photo.id]
            return (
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
              {upload?.status === "uploading" ? (
                <span className="absolute inset-x-0 bottom-0 bg-background/80 px-2 py-1 text-center text-xs text-muted-foreground">
                  {t("createPost.photoUploading")}
                </span>
              ) : null}
              {upload?.status === "failed" || upload?.status === "cancelled" ? (
                <span className="absolute inset-x-0 bottom-0 bg-destructive/80 px-2 py-1 text-center text-xs text-destructive-foreground">
                  {t("createPost.photoFailed")}
                </span>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                aria-label={t("createPost.removePhoto")}
                onClick={() => onRemovePhoto(photo.id)}
                className="absolute right-2 top-2"
              >
                <XIcon />
              </Button>
            </div>
            )
          })}
          {photos.length < PHOTO_LIMIT ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input text-muted-foreground transition-colors hover:bg-muted/50 disabled:pointer-events-none disabled:opacity-50",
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
  )
}
