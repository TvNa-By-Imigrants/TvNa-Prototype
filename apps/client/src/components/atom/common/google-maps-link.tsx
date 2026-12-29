import type { ComponentProps } from "react"
import { ExternalLinkIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type GoogleMapsLinkProps = Omit<ComponentProps<"a">, "href"> & {
  href: string | null | undefined
  /** A short link for a list row; the place's name is added to its accessible name. */
  compactFor?: string
}

/** Opens a place's saved Google Maps link in a new tab; renders nothing without one. */
export function GoogleMapsLink({
  href,
  compactFor,
  className,
  ...props
}: GoogleMapsLinkProps) {
  const { t } = useLanguage()
  if (!href) return null

  return (
    <a
      {...props}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={
        compactFor === undefined
          ? undefined
          : t("placeDetail.openPlaceInGoogleMaps").replace("{name}", () => compactFor)
      }
      className={cn(
        buttonVariants({
          variant: "outline",
          size: compactFor === undefined ? "lg" : "sm",
        }),
        compactFor === undefined ? "gap-2 font-semibold" : "h-8 gap-1.5",
        className,
      )}
    >
      <ExternalLinkIcon className="size-4 text-primary" aria-hidden="true" />
      {compactFor === undefined ? t("placeDetail.openInGoogleMaps") : "Google Maps"}
    </a>
  )
}
