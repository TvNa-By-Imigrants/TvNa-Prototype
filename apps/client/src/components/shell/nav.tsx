import { Link } from "@tanstack/react-router"
import {
  CalendarDaysIcon,
  HouseIcon,
  MapPinIcon,
  PlusIcon,
  RssIcon,
  type LucideIcon,
} from "lucide-react"

import { useLanguage, type TranslationKey } from "@/i18n"
import { cn } from "@/lib/utils"

export type NavItem = {
  labelKey: TranslationKey
  href: string
  icon: LucideIcon
}

/**
 * The four primary destinations: Home, Place, Plan, Feed.
 * Map is intentionally absent: it is not a top-level destination on any
 * breakpoint, and is reached from a place card or a place page instead.
 */
export const navItems: NavItem[] = [
  { labelKey: "nav.home", href: "/", icon: HouseIcon },
  { labelKey: "nav.place", href: "/place", icon: MapPinIcon },
  { labelKey: "nav.plan", href: "/plan", icon: CalendarDaysIcon },
  { labelKey: "nav.feed", href: "/feed", icon: RssIcon },
]

export type NavProps = {
  className?: string
}

export type BottomNavProps = NavProps & {
  onCreatePost: () => void
}

/**
 * Desktop top navigation (promoted from the mobile bottom bar).
 * Uses TanStack Router `<Link>` with activeProps for reliable active styling.
 */
export function NavLinks({ className }: NavProps) {
  const { t } = useLanguage()

  return (
    <nav aria-label={t("nav.primaryLabel")} className={cn("flex items-center gap-1", className)}>
      {navItems.map((item) => (
        <Link
          key={item.href}
          to={item.href}
          activeOptions={{ exact: item.href === "/" }}
          activeProps={{
            className: "border-primary text-primary font-semibold",
          }}
          inactiveProps={{
            className: "border-transparent text-muted-foreground hover:text-foreground",
          }}
          className="border-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors"
        >
          {t(item.labelKey)}
        </Link>
      ))}
    </nav>
  )
}

/**
 * Mobile bottom navigation bar (fixed; hidden from `lg` up).
 * Note: Design.md requires a 14px (`text-sm`) minimum for Khmer text;
 * English can use 12px (`text-xs`).
 *
 * The destinations match the desktop header, so Map is absent here too. The
 * create-post button owns the middle of the five cells and sits dead centre.
 */
export function BottomNav({ className, onCreatePost }: BottomNavProps) {
  const { language, t } = useLanguage()
  const middle = Math.floor(navItems.length / 2)

  return (
    <nav
      aria-label={t("nav.mobileLabel")}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card lg:hidden",
        className
      )}
    >
      <div className="grid grid-cols-5 px-2 pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item, index) => {
          const Icon = item.icon
          const link = (
            <Link
              key={item.href}
              to={item.href}
              activeOptions={{ exact: item.href === "/" }}
              activeProps={{
                className: "text-primary font-semibold",
              }}
              inactiveProps={{
                className: "text-muted-foreground hover:text-foreground",
              }}
              className={cn(
                "group flex flex-col items-center gap-1 py-2 font-medium transition-colors",
                language === "km" ? "text-sm" : "text-xs"
              )}
            >
              <Icon className="size-5 transition-colors group-[.active]:text-primary" />
              <span className="truncate">{t(item.labelKey)}</span>
            </Link>
          )

          if (index !== middle) return link

          return (
            <div key={`${item.href}-group`} className="contents">
              <button
                type="button"
                onClick={onCreatePost}
                aria-label={t("createPost.open")}
                className="flex flex-col items-center justify-center py-1"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95">
                  <PlusIcon aria-hidden="true" className="size-5" />
                </span>
              </button>
              {link}
            </div>
          )
        })}
      </div>
    </nav>
  )
}
