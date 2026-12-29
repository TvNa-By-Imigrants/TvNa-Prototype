import { ExternalLinkIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type GoogleMapsLinkProps = {
  href: string | null | undefined
  className?: string
}

/** Opens a place's saved Google Maps link in a new tab; renders nothing without one. */
export function GoogleMapsLink({ href, className }: GoogleMapsLinkProps) {
  const { t } = useLanguage()
  if (!href) return null

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        buttonVariants({ variant: "outline", size: "lg" }),
        "gap-2 font-semibold",
        className,
      )}
    >
      <ExternalLinkIcon className="size-4 text-primary" aria-hidden="true" />
      {t("placeDetail.openInGoogleMaps")}
    </a>
  )
}
