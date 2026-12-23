import { useEffect, useRef, useState, type ReactNode } from "react"
import { ImageIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

const ACCEPTED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"])
const ACCEPT = "image/png,image/jpeg,image/webp"

export type PhotoUploadProps = {
  file?: File | null
  previewSrc?: string | null
  fallback?: ReactNode
  showRemove?: boolean
  onFileChange: (file: File | null) => void
  loading?: boolean
  error?: string | null
  disabled?: boolean
  className?: string
}

/** Presentation-only picker: the parent owns upload timing and purpose. */
export function PhotoUpload({
  file = null,
  previewSrc = null,
  fallback,
  showRemove = Boolean(file || previewSrc),
  onFileChange,
  loading = false,
  error,
  disabled = false,
  className,
}: PhotoUploadProps) {
  const { t } = useLanguage()
  const inputRef = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const shownError = error ?? localError
  const shownPreview = previewUrl ?? previewSrc

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        disabled={disabled || loading}
        aria-label={t("profile.changePhoto")}
        className="hidden"
        onChange={(event) => {
          const next = event.target.files?.[0]
          event.target.value = ""
          if (!next) return
          if (!ACCEPTED_TYPES.has(next.type)) {
            setLocalError(t("profile.photoInvalid"))
            return
          }
          setLocalError(null)
          onFileChange(next)
        }}
      />

      <div className="flex items-center gap-3">
        <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-secondary-foreground ring-1 ring-border">
          {shownPreview ? (
            <img
              src={shownPreview}
              alt={t("profile.photoPreview")}
              className="size-full object-cover"
            />
          ) : (
            (fallback ?? <ImageIcon aria-hidden="true" className="size-4" />)
          )}
          {loading ? (
            <span className="absolute inset-0 flex items-center justify-center bg-background/70 text-[10px]">
              {t("createPost.photoUploading")}
            </span>
          ) : null}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || loading}
          onClick={() => inputRef.current?.click()}
        >
          {file ? t("profile.changePhoto") : t("createPost.photoButton")}
        </Button>

        {showRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || loading}
            onClick={() => {
              setLocalError(null)
              onFileChange(null)
            }}
          >
            <XIcon aria-hidden="true" />
            {t("profile.removePhoto")}
          </Button>
        ) : null}
      </div>

      {shownError ? (
        <p role="alert" className="text-xs text-destructive">
          {shownError}
        </p>
      ) : null}
    </div>
  )
}
