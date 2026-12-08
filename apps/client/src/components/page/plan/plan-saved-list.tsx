import { FolderOpenIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/i18n"
import type { Plan } from "@repo/contracts"

type PlanSavedListProps = {
  plans: Plan[]
  selectedId: string
  loading: boolean
  errorMessage: string | null
  openPending: boolean
  deletePending: boolean
  onSelect: (id: string) => void
  onOpen: () => void
  onDeleteRequest: () => void
}

export function PlanSavedList({
  plans,
  selectedId,
  loading,
  errorMessage,
  openPending,
  deletePending,
  onSelect,
  onOpen,
  onDeleteRequest,
}: PlanSavedListProps) {
  const { t } = useLanguage()

  return (
    <>
      <div className="flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row">
        <label className="sr-only" htmlFor="saved-plan-select">
          {t("planPage.selectSavedPlan")}
        </label>
        <select
          id="saved-plan-select"
          className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
          value={selectedId}
          onChange={(event) => onSelect(event.target.value)}
          disabled={loading || !plans.length}
        >
          <option value="">{t("planPage.selectSavedPlan")}</option>
          {plans.map((plan) => (
            <option key={plan.id} value={plan.id}>
              {plan.title}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          disabled={!selectedId || openPending}
          onClick={onOpen}
        >
          <FolderOpenIcon className="size-4" aria-hidden="true" />
          {openPending ? t("planPage.loadingPlan") : t("planPage.openPlan")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="gap-2"
          disabled={!selectedId || deletePending}
          onClick={onDeleteRequest}
        >
          <Trash2Icon className="size-4" aria-hidden="true" />
          {t("planPage.deletePlan")}
        </Button>
      </div>

      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("planPage.loadingPlans")}
        </p>
      ) : null}
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      {!loading && !errorMessage && plans.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("planPage.noSavedPlans")}
        </p>
      ) : null}
    </>
  )
}
