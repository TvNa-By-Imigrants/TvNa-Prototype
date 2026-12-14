import { CalendarDaysIcon, MapPinIcon } from "lucide-react"

import { Card } from "@/components/ui/card"
import type { Profile } from "@/types/profile"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type ProfileIntroCardProps = {
  profile: Profile
}

export function ProfileIntroCard({ profile }: ProfileIntroCardProps) {
  const { language, t } = useLanguage()
  const bio = language === "km" ? profile.bioKm : profile.bio
  const location = language === "km" ? profile.locationKm : profile.location

  return (
    <Card className="gap-3 rounded-xl p-4">
      <h2 className="font-semibold text-foreground">{t("profile.intro")}</h2>
      {bio ? (
        <p
          className={cn(
            "text-sm text-muted-foreground",
            language === "km" && "leading-relaxed",
          )}
        >
          {bio}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        {location ? (
          <p className="flex items-center gap-2">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
            {location}
          </p>
        ) : null}
        <p className="flex items-center gap-2">
          <CalendarDaysIcon aria-hidden="true" className="size-4 shrink-0" />
          {t("profile.joined")} {profile.joined}
        </p>
      </div>
    </Card>
  )
}
