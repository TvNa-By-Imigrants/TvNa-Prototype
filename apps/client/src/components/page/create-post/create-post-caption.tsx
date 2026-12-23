import type { RefObject } from "react"

import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type CreatePostCaptionProps = {
  title: string
  body: string
  invalid: boolean
  textareaRef: RefObject<HTMLTextAreaElement | null>
  onTitleChange: (value: string) => void
  onBodyChange: (value: string) => void
}

export function CreatePostCaption({
  title,
  body,
  invalid,
  textareaRef,
  onTitleChange,
  onBodyChange,
}: CreatePostCaptionProps) {
  const { language, t } = useLanguage()
  const isKm = language === "km"

  return (
    <>
      <Input
        value={title}
        placeholder={t("createPost.titlePlaceholder")}
        aria-label={t("createPost.titleLabel")}
        onChange={(event) => onTitleChange(event.target.value)}
        className="border-0 bg-transparent px-0 text-base font-semibold text-foreground placeholder:text-muted-foreground focus-visible:ring-0"
      />

      <Field data-invalid={invalid}>
        <textarea
          ref={textareaRef}
          aria-label={t("createPost.bodyLabel")}
          placeholder={t("createPost.bodyPlaceholder")}
          value={body}
          rows={4}
          onChange={(event) => onBodyChange(event.target.value)}
          className={cn(
            "w-full resize-none border-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:opacity-50",
            isKm && "leading-relaxed",
          )}
        />
      </Field>
    </>
  )
}
