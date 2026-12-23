import { LogoMark } from "@/components/shell/logo"
import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type AuthDialogHeaderProps = {
  isLogin: boolean
}

export function AuthDialogHeader({ isLogin }: AuthDialogHeaderProps) {
  const { language, t } = useLanguage()

  return (
    <header className="flex flex-col gap-1.5 pr-8 sm:items-center sm:gap-3 sm:pr-0 sm:text-center">
      <div className="hidden items-center gap-2 sm:flex">
        <LogoMark className="size-8 rounded-lg" />
        <span className="text-lg font-semibold tracking-tight text-foreground">
          TvNa
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          {t(isLogin ? "auth.loginTitle" : "auth.registerTitle")}
        </h1>
        <p
          className={cn(
            "text-sm text-muted-foreground",
            language === "km" && "leading-relaxed",
          )}
        >
          {t(isLogin ? "auth.loginSubtitle" : "auth.registerSubtitle")}
        </p>
      </div>
    </header>
  )
}
