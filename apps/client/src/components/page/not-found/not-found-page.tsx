import { Link } from "@tanstack/react-router"
import { FileQuestionIcon, HouseIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useLanguage } from "@/i18n"

export type NotFoundPageProps = {
  title?: string
  description?: string
  data?: unknown
}

export function NotFoundPage({ title, description }: NotFoundPageProps = {}) {
  const { t } = useLanguage()

  return (
    <div className="flex min-h-[60vh] items-center justify-center py-10 sm:py-16">
      <Card className="w-full max-w-md border-border/80 bg-card/90 shadow-sm backdrop-blur-xs">
        <CardContent className="flex flex-col items-center gap-5 p-6 text-center sm:p-8">
          <div className="flex size-20 items-center justify-center rounded-2xl bg-muted text-muted-foreground shadow-inner">
            <FileQuestionIcon className="size-9 stroke-[1.75]" />
          </div>

          <div className="flex flex-col items-center gap-2">
            <Badge variant="secondary" className="px-2.5 py-0.5 text-xs font-semibold">
              {t("notFound.badge")}
            </Badge>

            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {title ?? t("notFound.title")}
            </h1>

            <p className="max-w-sm text-sm text-muted-foreground sm:text-base">
              {description ?? t("notFound.description")}
            </p>
          </div>

          <div className="flex w-full justify-center pt-2">
            <Link to="/" className="w-full sm:w-auto">
              <Button variant="default" className="w-full sm:w-auto gap-2 cursor-pointer">
                <HouseIcon className="size-4" />
                <span>{t("notFound.backHome")}</span>
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
