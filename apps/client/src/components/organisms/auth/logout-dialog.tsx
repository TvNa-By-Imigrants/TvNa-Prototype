import { LogOutIcon, TriangleAlertIcon } from "lucide-react"

import { Button } from "@/components/atom/common/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type LogoutDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  pending?: boolean
}

export function LogoutDialog({
  open,
  onOpenChange,
  onConfirm,
  pending,
}: LogoutDialogProps) {
  const { language, t } = useLanguage()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm gap-5">
        <div className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <LogOutIcon className="size-5" />
        </div>
        <DialogHeader>
          <DialogTitle>{t("auth.logoutTitle")}</DialogTitle>
          <DialogDescription
            className={cn(language === "km" && "leading-relaxed")}
          >
            {t("auth.logoutBody")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            className="h-10"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            {t("auth.logoutCancel")}
          </Button>
          <Button
            variant="destructive"
            className="h-10"
            disabled={pending}
            onClick={onConfirm}
          >
            {pending ? (
              <TriangleAlertIcon className="size-4 animate-pulse" />
            ) : null}
            {t("auth.logoutConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
