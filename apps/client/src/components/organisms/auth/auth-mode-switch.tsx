import { useLanguage } from "@/i18n"
import { cn } from "@/lib/utils"

export type AuthModeSwitchProps = {
  isLogin: boolean
  onSwitch: () => void
}

export function AuthModeSwitch({ isLogin, onSwitch }: AuthModeSwitchProps) {
  const { language, t } = useLanguage()

  return (
    <p
      className={cn(
        "text-center text-sm text-muted-foreground",
        language === "km" && "leading-relaxed",
      )}
    >
      {t(isLogin ? "auth.noAccount" : "auth.haveAccount")}{" "}
      <button
        type="button"
        onClick={onSwitch}
        className="font-semibold text-secondary-foreground underline-offset-4 hover:underline"
      >
        {t(isLogin ? "auth.goRegister" : "auth.goLogin")}
      </button>
    </p>
  )
}
