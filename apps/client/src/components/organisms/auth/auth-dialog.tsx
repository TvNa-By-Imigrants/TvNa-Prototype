import { useCallback, useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"

import { Button } from "@/components/atom/common/button"
import {
  Dialog,
  DialogContent,
  dialogSheetClass,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { useLanguage, type TranslationKey } from "@/i18n"
import { signIn, signUp } from "@/lib/auth"
import type { AuthMode } from "@/lib/auth-dialog"
import { cn } from "@/lib/utils"
import {
  createLoginSchema,
  createRegisterSchema,
  type AuthMessages,
} from "@/lib/validations/auth"

import { AuthDialogHeader } from "./auth-dialog-header"
import {
  AuthEmailField,
  AuthNameField,
  AuthPasswordField,
  AuthRememberField,
  AuthTermsField,
} from "./auth-form-fields"

export type { AuthMode }
export { LogoutDialog } from "./logout-dialog"
export type { LogoutDialogProps } from "./logout-dialog"

export type AuthDialogProps = {
  open: boolean
  mode: AuthMode
  onOpenChange: (open: boolean) => void
  onSignedIn?: () => void
}

const messagesFor = (t: (key: TranslationKey) => string): AuthMessages => ({
  nameRequired: t("auth.errNameRequired"),
  nameTooLong: t("auth.errNameLong"),
  nameInvalid: t("auth.errNameInvalid"),
  emailRequired: t("auth.errEmailRequired"),
  emailInvalid: t("auth.errEmailInvalid"),
  passwordRequired: t("auth.errPasswordRequired"),
  passwordTooShort: t("auth.errPasswordShort"),
  confirmRequired: t("auth.errConfirmRequired"),
  confirmMismatch: t("auth.errConfirmMismatch"),
  termsRequired: t("auth.errTermsRequired"),
})

export function AuthDialog({
  open,
  mode,
  onOpenChange,
  onSignedIn,
}: AuthDialogProps) {
  const { language, t } = useLanguage()
  const [activeMode, setActiveMode] = useState<AuthMode>(mode)
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [values, setValues] = useState<Record<string, string>>({})
  const [rememberMe, setRememberMe] = useState(true)
  const [acceptTerms, setAcceptTerms] = useState(false)

  const isLogin = activeMode === "login"
  const messages = messagesFor(t)

  const reset = useCallback((next: AuthMode) => {
    setActiveMode(next)
    setErrors({})
    setValues({})
    setShowPassword(false)
    setShowConfirm(false)
    setAcceptTerms(false)
  }, [])

  // The shell keeps this dialog mounted, so the initial mode would otherwise
  // stick and the Register button would open the login form.
  useEffect(() => {
    if (!open) return
    reset(mode)
  }, [open, mode, reset])

  const setValue = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const fail = (title: string, description: string, field?: string) => {
    toast.error(title, { description, duration: 6000 })
    if (field) setErrors((prev) => ({ ...prev, [field]: description }))
  }

  // One toast per failed submit: on a phone the field errors are hidden, so
  // this is the only text explaining why the form refused.
  const failValidation = (issues: { path: (string | number | symbol)[]; message: string }[]) => {
    setErrors(fieldErrors(issues))
    toast.error(t("auth.errValidationTitle"), {
      description: t("auth.errValidationBody"),
      duration: 6000,
    })
  }

  const submitLogin = async (email: string, password: string) => {
    const result = await signIn(email, password, rememberMe)
    if (result.ok) {
      onOpenChange(false)
      onSignedIn?.()
      return
    }
    fail(
      t("auth.errSignInTitle"),
      result.status === 401
        ? t("auth.errIncorrectCredentials")
        : t("auth.errGeneric"),
      result.status === 401 ? "password" : undefined,
    )
  }

  const submitRegister = async (
    name: string,
    email: string,
    password: string,
  ) => {
    const result = await signUp(name, email, password)
    if (result.ok) {
      onOpenChange(false)
      onSignedIn?.()
      return
    }
    fail(
      t("auth.errSignUpTitle"),
      result.status === 409
        ? t("auth.errDuplicateEmail")
        : t("auth.errGeneric"),
      result.status === 409 ? "email" : undefined,
    )
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isLogin) {
      const parsed = createLoginSchema(messages).safeParse({
        email: values.email ?? "",
        password: values.password ?? "",
      })
      if (!parsed.success) {
        failValidation(parsed.error.issues)
        return
      }
      setSubmitting(true)
      try {
        await submitLogin(parsed.data.email, parsed.data.password)
      } finally {
        setSubmitting(false)
      }
      return
    }

    const parsed = createRegisterSchema(messages).safeParse({
      name: values.name ?? "",
      email: values.email ?? "",
      password: values.password ?? "",
      confirmPassword: values.confirmPassword ?? "",
      acceptTerms,
    })
    if (!parsed.success) {
      failValidation(parsed.error.issues)
      return
    }
    setSubmitting(true)
    try {
      await submitRegister(parsed.data.name, parsed.data.email, parsed.data.password)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "gap-0 p-0",
          dialogSheetClass,
          "sm:w-[calc(100vw-2rem)] sm:max-w-[420px]",
        )}
      >
        <div className="flex flex-col gap-3 p-4 sm:gap-5 sm:p-6">
          <AuthDialogHeader isLogin={isLogin} />

          <form onSubmit={handleSubmit} noValidate>
            <FieldGroup className="gap-2.5 sm:gap-3">
              {!isLogin && (
                <AuthNameField
                  value={values.name ?? ""}
                  error={errors.name}
                  onChange={(value) => setValue("name", value)}
                />
              )}

              <AuthEmailField
                value={values.email ?? ""}
                error={errors.email}
                onChange={(value) => setValue("email", value)}
              />

              <AuthPasswordField
                mode={activeMode}
                value={values.password ?? ""}
                error={errors.password}
                visible={showPassword}
                onToggleVisibility={() => setShowPassword((prev) => !prev)}
                onChange={(value) => setValue("password", value)}
              />

              {isLogin ? (
                <AuthRememberField
                  checked={rememberMe}
                  onChange={setRememberMe}
                />
              ) : (
                <>
                  <AuthPasswordField
                    mode={activeMode}
                    isConfirm
                    value={values.confirmPassword ?? ""}
                    error={errors.confirmPassword}
                    visible={showConfirm}
                    onToggleVisibility={() =>
                      setShowConfirm((prev) => !prev)
                    }
                    onChange={(value) => setValue("confirmPassword", value)}
                  />

                  <AuthTermsField
                    checked={acceptTerms}
                    error={errors.acceptTerms}
                    onChange={(checked) => {
                      setAcceptTerms(checked)
                      setErrors((prev) => {
                        if (!prev.acceptTerms) return prev
                        const next = { ...prev }
                        delete next.acceptTerms
                        return next
                      })
                    }}
                  />
                </>
              )}

              <Button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-lg text-base font-semibold"
              >
                {t(
                  submitting
                    ? "auth.submitting"
                    : isLogin
                      ? "auth.loginAction"
                      : "auth.registerAction",
                )}
              </Button>
            </FieldGroup>
          </form>

          <p
            className={cn(
              "text-center text-sm text-muted-foreground",
              language === "km" && "leading-relaxed",
            )}
          >
            {t(isLogin ? "auth.noAccount" : "auth.haveAccount")}{" "}
            <button
              type="button"
              onClick={() => reset(isLogin ? "register" : "login")}
              className="font-semibold text-secondary-foreground underline-offset-4 hover:underline"
            >
              {t(isLogin ? "auth.goRegister" : "auth.goLogin")}
            </button>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function fieldErrors(issues: { path: (string | number | symbol)[]; message: string }[]) {
  const next: Record<string, string> = {}
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "")
    if (key && !next[key]) next[key] = issue.message
  }
  return next
}

