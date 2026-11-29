import { Skeleton } from "@/components/ui/skeleton"

/**
 * Skeleton placeholder for PlaceCard during initial and infinite scroll load.
 */
export function PlaceCardSkeleton() {
  return (
    <div
      data-slot="place-card-skeleton"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card p-3 shadow-xs"
    >
      <Skeleton className="aspect-16/9 w-full rounded-lg" />
      <div className="flex items-center justify-between pt-3">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-10" />
      </div>
      <Skeleton className="mt-2 h-5 w-4/5" />
      <div className="mt-3 flex items-center gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="mt-auto flex gap-2 pt-4">
        <Skeleton className="h-8 flex-1 rounded-md" />
        <Skeleton className="h-8 flex-1 rounded-md" />
      </div>
    </div>
  )
}
