import { useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { FlameIcon, SparklesIcon } from "lucide-react"

import { PlaceCardSkeleton } from "@/components/atom/common"
import { FeedCard, PlaceCard } from "@/components/cards"
import { PlaceDetailPage } from "@/components/page/place-detail"
import { Skeleton } from "@/components/ui/skeleton"
import { toFeedPost } from "@/data"
import { useHomeFeed } from "@/features/feed"
import { usePartneredPlaces } from "@/features/places"
import { useLanguage } from "@/i18n"
import { useOptionalPermissions } from "@/lib/permissions"
import { usePlan } from "@/lib/plan-context"
import type { Place } from "@repo/contracts"

import { HeroBanner } from "./hero-banner"
import { SectionHeader } from "./section-header"

/**
 * Home discovery page.
 * - Hero banner: Auto-slides looped promo for brand + partner places.
 * - Feed section: Exactly 4 fresh picks, "View All" navigates to /feed.
 * - Places section: Partnered places only for promotion, "View All" navigates to /place.
 */
export function HomeView() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const { addStop } = usePlan()
  const permissions = useOptionalPermissions()
  const user = permissions?.user
  // When a provider is mounted but still resolving the session, hold the feed
  // so we don't fetch for the guest key and then refetch once signed in.
  const isSessionLoading = permissions?.isLoading ?? false
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null)

  const viewOnMap = (place: Place) => {
    navigate({ to: "/map", search: { place: place.id } })
  }

  const { data: placesData, isLoading: isPlacesLoading } = usePartneredPlaces(4)

  const { data: postsData, isLoading: isPostsLoading } = useHomeFeed(
    user?.id ?? null,
    { enabled: permissions === null || !permissions.isLoading },
  )

  // Only show the first 4 feed posts on Home
  const homeFeedPosts = (postsData?.items ?? []).map(toFeedPost).slice(0, 4)

  // Live partnered places fetched from the backend API
  const homePartneredPlaces = placesData?.items ?? []

  if (selectedPlace) {
    return (
      <PlaceDetailPage
        place={selectedPlace}
        photos={selectedPlace.photos}
        onViewOnMap={viewOnMap}
        onAddToPlan={addStop}
        onBack={() => setSelectedPlace(null)}
      />
    )
  }

  return (
    <div className="flex flex-col gap-8 lg:gap-10">
      {/* Auto-sliding looped Hero Banner */}
      <HeroBanner />

      {/* Fresh Picks Community Feed Section (4 items max) */}
      <section className="flex flex-col gap-4">
        <SectionHeader
          icon={<FlameIcon aria-hidden="true" className="size-5 text-rating" />}
          title={t("discovery.feedTitle")}
          subtitle={t("discovery.feedSubtitle")}
          viewAll={t("discovery.viewAll")}
          onViewAll={() => navigate({ to: "/feed" })}
        />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {isSessionLoading || isPostsLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={`feed-skeleton-${index}`}
                  data-slot="feed-card-skeleton"
                  className="flex flex-col gap-2 rounded-2xl border border-border p-3"
                >
                  <Skeleton className="aspect-[16/9] w-full rounded-xl" />
                  <Skeleton className="h-4 w-3/4 rounded" />
                  <Skeleton className="h-3 w-1/2 rounded" />
                </div>
              ))
            : homeFeedPosts.map((post) => (
                <FeedCard key={post.id} post={post} />
              ))}
        </div>
      </section>

      {/* Partnered Places to Hang Out Section (Partnered only) */}
      <section className="flex flex-col gap-4">
        <SectionHeader
          icon={<SparklesIcon aria-hidden="true" className="size-5 text-primary" />}
          title={t("discovery.placesTitle")}
          subtitle={t("discovery.placesSubtitle")}
          viewAll={t("discovery.viewAll")}
          onViewAll={() => navigate({ to: "/place" })}
        />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {isPlacesLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <PlaceCardSkeleton key={`place-skeleton-${index}`} />
              ))
            : homePartneredPlaces.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  onClick={(p) => setSelectedPlace(p)}
                  onViewOnMap={viewOnMap}
                  onAddToPlan={addStop}
                />
              ))}
        </div>
      </section>
    </div>
  )
}
