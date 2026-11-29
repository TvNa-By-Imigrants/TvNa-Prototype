import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export function ProfileSkeleton() {
  return (
    <div data-testid="profile-skeleton" className="mx-auto flex w-full max-w-5xl flex-col">
      {/* Header Skeleton */}
      <header className="relative">
        <Skeleton className="h-32 w-full rounded-none bg-muted sm:h-40 lg:h-48" />
        <div className="px-1 sm:px-2">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <Skeleton className="-mt-10 size-20 shrink-0 rounded-full ring-4 ring-background sm:-mt-14 sm:size-28" />
            <div className="min-w-0 flex-1 space-y-2 pb-1">
              <Skeleton className="h-6 w-40 sm:h-7 sm:w-48" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="w-full sm:w-auto sm:pb-1">
              <Skeleton className="h-9 w-28 rounded-md" />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      </header>

      {/* Tabs Skeleton */}
      <div className="mt-4 border-b border-border pb-2.5">
        <div className="flex gap-4">
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-6 w-20" />
        </div>
      </div>

      {/* Main Content Skeleton */}
      <div className="grid gap-5 py-5 lg:grid-cols-[280px_1fr] lg:gap-6">
        <aside className="space-y-3">
          <Card className="gap-3 rounded-xl p-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <div className="space-y-2 pt-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-36" />
            </div>
          </Card>
        </aside>

        <div className="space-y-4">
          <Card className="rounded-xl p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
            <Skeleton className="mt-4 h-48 w-full rounded-lg" />
            <Skeleton className="mt-3 h-4 w-3/4" />
          </Card>
        </div>
      </div>
    </div>
  )
}
