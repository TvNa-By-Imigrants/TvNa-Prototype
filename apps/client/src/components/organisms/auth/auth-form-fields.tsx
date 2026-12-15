import { EyeIcon, EyeOffIcon } from "lucide-react"

import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/i18n"
import type { AuthMode } from "@/lib/auth-dialog"
import { cn } from "@/lib/utils"
import { NAME_MAX_LENGTH } from "@/lib/validations/auth"

const inputClass = "h-11 rounded-lg px-3 text-base md:text-sm"

export type AuthNameFieldProps = {
  value: string
  error?: string
  onChange: (value: string) => void
}

export function AuthNameField({ value, error, onChange }: AuthNameFieldProps) {
  const { t } = useLanguage()

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="auth-name">{t("auth.name")}</FieldLabel>
      <Input
        id="auth-name"
        className={inputClass}
        autoComplete="name"
        placeholder={t("auth.namePlaceholder")}
        maxLength={NAME_MAX_LENGTH}
        value={value}
        aria-invalid={!!error}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError className="hidden sm:block">{error}</FieldError>
    </Field>
  )
}

export type AuthEmailFieldProps = AuthNameFieldProps

export function AuthEmailField({
  value,
  error,
  onChange,
}: AuthEmailFieldProps) {
  const { t } = useLanguage()

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="auth-email">{t("auth.email")}</FieldLabel>
      <Input
        id="auth-email"
        className={inputClass}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder={t("auth.emailPlaceholder")}
        value={value}
        aria-invalid={!!error}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError className="hidden sm:block">{error}</FieldError>
    </Field>
  )
}

export type AuthPasswordFieldProps = {
  mode: AuthMode
  isConfirm?: boolean
  value: string
  error?: string
  visible: boolean
  onToggleVisibility: () => void
  onChange: (value: string) => void
}

export function AuthPasswordField({
  mode,
  isConfirm = false,
  value,
  error,
  visible,
  onToggleVisibility,
  onChange,
}: AuthPasswordFieldProps) {
  const { t } = useLanguage()
  const id = isConfirm ? "auth-confirm" : "auth-password"

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>
        {t(isConfirm ? "auth.confirmPassword" : "auth.password")}
      </FieldLabel>
      <div className="relative">
        <Input
          id={id}
          className={cn(inputClass, "pr-11")}
          type={visible ? "text" : "password"}
          autoComplete={
            !isConfirm && mode === "login" ? "current-password" : "new-password"
          }
          placeholder={t(
            isConfirm
              ? "auth.confirmPasswordPlaceholder"
              : "auth.passwordPlaceholder",
          )}
          value={value}
          aria-invalid={!!error}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label={t(visible ? "auth.hidePassword" : "auth.showPassword")}
          aria-pressed={visible}
          onClick={onToggleVisibility}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        >
          {visible ? (
            <EyeOffIcon className="size-4" />
          ) : (
            <EyeIcon className="size-4" />
          )}
        </button>
      </div>
      <FieldError className="hidden sm:block">{error}</FieldError>
    </Field>
  )
}

export type AuthRememberFieldProps = {
  checked: boolean
  onChange: (checked: boolean) => void
}

export function AuthRememberField({
  checked,
  onChange,
}: AuthRememberFieldProps) {
  const { t } = useLanguage()

  return (
    <Field orientation="horizontal" className="w-fit">
      <Checkbox
        id="auth-remember"
        checked={checked}
        onCheckedChange={(next) => onChange(next === true)}
      />
      <FieldLabel htmlFor="auth-remember" className="font-normal">
        {t("auth.rememberMe")}
      </FieldLabel>
    </Field>
  )
}

export type AuthTermsFieldProps = {
  checked: boolean
  error?: string
  onChange: (checked: boolean) => void
}

export function AuthTermsField({
  checked,
  error,
  onChange,
}: AuthTermsFieldProps) {
  const { t } = useLanguage()

  return (
    <Field data-invalid={!!error}>
      <Field orientation="horizontal">
        <Checkbox
          id="auth-terms"
          checked={checked}
          aria-invalid={!!error}
          onCheckedChange={(next) => onChange(next === true)}
        />
        <FieldContent className="gap-1">
          <FieldLabel htmlFor="auth-terms" className="font-normal">
            {t("auth.agreeTerms")}
          </FieldLabel>
          <FieldError className="hidden sm:block">{error}</FieldError>
        </FieldContent>
      </Field>
    </Field>
  )
}
