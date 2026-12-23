import { FilePlus2Icon, SaveIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/i18n"

type PlanSavePanelProps = {
  title: string
  onTitleChange: (value: string) => void
  onSave: () => void
  onNewPlan: () => void
  saving: boolean
  saveDisabled: boolean
}

export function PlanSavePanel({
  title,
  onTitleChange,
  onSave,
  onNewPlan,
  saving,
  saveDisabled,
}: PlanSavePanelProps) {
  const { t } = useLanguage()

  return (
    <>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("planPage.planName")}
        <Input
          aria-label={t("planPage.planName")}
          value={title}
          maxLength={200}
          placeholder={t("planPage.planNamePlaceholder")}
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </label>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          className="gap-2"
          disabled={saveDisabled}
          onClick={onSave}
        >
          <SaveIcon className="size-4" aria-hidden="true" />
          {saving ? t("planPage.savingPlan") : t("planPage.savePlan")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={onNewPlan}
        >
          <FilePlus2Icon className="size-4" aria-hidden="true" />
          {t("planPage.newPlan")}
        </Button>
      </div>
    </>
  )
}
