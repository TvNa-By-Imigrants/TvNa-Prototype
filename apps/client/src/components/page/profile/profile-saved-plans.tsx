import { LockKeyholeIcon } from "lucide-react"

import { PlanCard } from "@/components/cards"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/i18n"
import type { SavedPlan } from "@/types/profile"

import { ProfileEmptyState } from "./profile-empty-state"

export type ProfileSavedPlansProps = {
  loading: boolean
  failed: boolean
  plans: SavedPlan[]
  onRetry: () => void
}

export function ProfileSavedPlans({
  loading,
  failed,
  plans,
  onRetry,
}: ProfileSavedPlansProps) {
  const { t } = useLanguage()

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center gap-2 rounded-xl border-border/70 bg-muted/40 p-3 text-sm text-muted-foreground">
        <LockKeyholeIcon aria-hidden="true" className="size-4 shrink-0" />
        {t("profile.privateNote")}
      </Card>
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("profile.loadingPlans")}
        </p>
      ) : failed ? (
        <div role="alert" className="flex flex-col items-center gap-3 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            {t("profile.plansLoadError")}
          </p>
          <Button type="button" variant="outline" onClick={onRetry}>
            {t("profile.retry")}
          </Button>
        </div>
      ) : plans.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </div>
      ) : (
        <ProfileEmptyState
          title={t("profile.emptyPlansTitle")}
          body={t("profile.emptyPlansBody")}
          action={{ label: "planPage.newPlan", to: "/plan" }}
        />
      )}
    </div>
  )
}
