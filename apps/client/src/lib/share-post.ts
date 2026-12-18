import { toast } from "sonner"
import type { FeedPost } from "@/data"
import { translate } from "@/i18n/translations"

export type SharePostResult = {
  method: "share" | "clipboard" | "aborted"
}

export type SharePostOptions = {
  url?: string
  successToast?: string
}

export function createPostShareUrl(
  postId: string,
  origin: string = typeof window === "undefined" ? "" : window.location.origin,
): string {
  return `${origin}/feed#${encodeURIComponent(postId)}`
}

export async function sharePost(
  post: FeedPost,
  options?: SharePostOptions,
): Promise<SharePostResult> {
  const url = options?.url ?? createPostShareUrl(post.id)

  const shareData = {
    title: post.title,
    text: post.description,
    url,
  }

  // 1. Try Web Share API if supported
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share(shareData)
      return { method: "share" }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return { method: "aborted" }
      }
      // Non-abort error: proceed to clipboard fallback
    }
  }

  // 2. Clipboard fallback
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    } else if (typeof document !== "undefined") {
      const textArea = document.createElement("textarea")
      textArea.value = url
      textArea.style.position = "fixed"
      textArea.style.opacity = "0"
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand("copy")
      document.body.removeChild(textArea)
    }

    // LanguageProvider mirrors the chosen language onto <html lang>.
    const language =
      typeof document !== "undefined" && document.documentElement.lang === "km"
        ? "km"
        : "en"
    const toastMessage =
      options?.successToast ?? translate(language, "card.linkCopied")
    toast.success(toastMessage)
    return { method: "clipboard" }
  } catch (copyErr) {
    console.error("Failed to copy post link to clipboard:", copyErr)
    return { method: "aborted" }
  }
}
