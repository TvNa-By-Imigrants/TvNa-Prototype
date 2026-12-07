import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  CalendarDaysIcon,
  CompassIcon,
  FileQuestionIcon,
  LockKeyholeIcon,
  MapPinIcon,
} from "lucide-react"

import { FeedCard, PlanCard } from "@/components/cards"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { NotFoundPage } from "@/components/page/not-found"
import { ProfileSkeleton } from "./profile-skeleton"
import { toFeedPost, type FeedPost } from "@/data"
import { normalizeHandle, type Profile, type SavedPlan } from "@/types/profile"
import { useLanguage } from "@/i18n"
import { useUserProfile } from "@/features/profile"
import { openAuthDialog } from "@/lib/auth-dialog"
import { ApiRequestError } from "@/lib/api"
import { fetchPlans } from "@/lib/plans-api"
import { fetchFollowStatus, toggleFollow } from "@/lib/follows-api"
import { fetchPosts } from "@/lib/posts-api"
import { usePermissions } from "@/lib/permissions"
import { useProfileContext } from "@/lib/profile-context"
import { cn } from "@/lib/utils"

import { EditProfileDialog } from "./edit-profile-dialog"
import { ProfileHeader } from "./profile-header"

// GitHub's line treatment: the underline belongs to the label, not the row.
const tabTriggerClass =
  "h-auto flex-none rounded-none border-0 pr-3 pl-0 pb-2.5 text-sm font-medium text-muted-foreground after:bottom-0 after:h-0.5 after:bg-primary after:opacity-0 hover:text-foreground data-active:border-0 data-active:bg-transparent data-active:text-foreground data-active:after:opacity-100"

type Tab = "posts" | "saved"

function IntroCard({ profile }: { profile: Profile }) {
  const { language, t } = useLanguage()
  const bio = language === "km" ? profile.bioKm : profile.bio
  const location = language === "km" ? profile.locationKm : profile.location

  return (
    <Card className="gap-3 rounded-xl p-4">
      <h2 className="font-semibold text-foreground">{t("profile.intro")}</h2>
      {bio ? (
        <p className={cn("text-sm text-muted-foreground", language === "km" && "leading-relaxed")}>
          {bio}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        {location ? (
          <p className="flex items-center gap-2">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
            {location}
          </p>
        ) : null}
        <p className="flex items-center gap-2">
          <CalendarDaysIcon aria-hidden="true" className="size-4 shrink-0" />
          {t("profile.joined")} {profile.joined}
        </p>
      </div>
    </Card>
  )
}

function EmptyState({
  title,
  body,
}: {
  title: string
  body: string
}) {
  const { t } = useLanguage()

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <FileQuestionIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-medium text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
      <Link to="/place">
        <Button variant="outline" className="gap-2">
          <CompassIcon aria-hidden="true" className="size-4" />
          {t("profile.explorePlaces")}
        </Button>
      </Link>
    </div>
  )
}

export type ProfilePageProps = {
  handle: string
}

export function ProfilePage({ handle }: ProfilePageProps) {
  const { language, t } = useLanguage()
  const navigate = useNavigate()
  const { user } = usePermissions()
  const { getProfile, updateProfile } = useProfileContext()
  const [tab, setTab] = useState<Tab>("posts")
  const [following, setFollowing] = useState(false)
  const [followingBusy, setFollowingBusy] = useState(false)
  const [targetUserId, setTargetUserId] = useState<string | null>(null)
  const followTouchedRef = useRef(false)
  const [editOpen, setEditOpen] = useState(false)
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([])
  const [plansLoading, setPlansLoading] = useState(false)
  const [plansLoadFailed, setPlansLoadFailed] = useState(false)
  const [plansRetry, setPlansRetry] = useState(0)
  const [missingProfile, setMissingProfile] = useState<string | null>(null)

  const profile = getProfile(handle)
  const [profileLoading, setProfileLoading] = useState(!profile)
  const {
    data: userProfile,
    dataUpdatedAt,
    isFetchedAfterMount,
    isError,
    error,
  } = useUserProfile(handle)
  // Tracks the last dataUpdatedAt applied per handle so cached data is not
  // reapplied on a language/user change or when revisiting a handle.
  const appliedAtByHandleRef = useRef(new Map<string, number>())

  // Reset per-profile local state when the handle changes so navigating between
  // profiles never leaks the previous profile's tab or follow toggle.
  useEffect(() => {
    setTab("posts")
    setFollowing(false)
    setFollowingBusy(false)
    setTargetUserId(null)
    followTouchedRef.current = false
    setMissingProfile(null)
    setProfileLoading(!getProfile(handle))
    // Reset only when navigating to a different handle; `getProfile` changes
    // identity when the profile loads, which must not clear the follow state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle])

  // The signed-in user is the owner when the resolved profile is their own.
  const isOwner = !!user && targetUserId !== null && targetUserId === user.id
  const [apiPosts, setApiPosts] = useState<FeedPost[]>([])
  const posts = apiPosts

  // Prefer the live community feed so posts appear on the profile as soon as
  // they are published; fall back to the mock catalog for unseeded authors.
  useEffect(() => {
    let active = true
    fetchPosts({ page: 1, limit: 100 })
      .then(({ items }) => {
        if (!active) return
        const targetHandle = normalizeHandle(profile?.sourceHandle ?? handle).toLowerCase()
        const resolvedId = targetUserId
        setApiPosts(
          items.map(toFeedPost).filter((post) => {
            if (
              resolvedId &&
              (post.userId === resolvedId || post.author.id === resolvedId)
            ) {
              return true
            }
            const pHandle = normalizeHandle(post.author.handle ?? "").toLowerCase()
            const pId = post.author.id ?? ""
            return pHandle === targetHandle || pId === targetHandle
          }),
        )
      })
      .catch(() => {
        if (active) setApiPosts([])
      })

    return () => {
      active = false
    }
  }, [handle, targetUserId, profile?.sourceHandle])

  useEffect(() => {
    // Only react to results fetched after this mount, so a cached error (W1)
    // or a stale response (C1) cannot render a stale or missing state.
    if (!isFetchedAfterMount) {
      if (!profile) setProfileLoading(true)
      return
    }

    if (isError) {
      if (error instanceof ApiRequestError && error.statusCode === 404) {
        setMissingProfile(handle)
      } else {
        console.error("Could not load the profile", error)
        setMissingProfile(handle)
      }
      setProfileLoading(false)
      return
    }

    if (!userProfile) {
      if (!profile) setProfileLoading(true)
      return
    }

    // Apply the full server mapping only once per fresh response; do not
    // reapply a response already written to the store.
    if (appliedAtByHandleRef.current.get(handle) === dataUpdatedAt) {
      setProfileLoading(false)
      return
    }
    appliedAtByHandleRef.current.set(handle, dataUpdatedAt)

    setTargetUserId(userProfile.id)
    updateProfile(handle, {
      name: userProfile.name,
      handle: userProfile.handle ?? handle,
      avatar: userProfile.image ?? undefined,
      bio: userProfile.bio ?? "",
      bioKm: userProfile.bio ?? "",
      location: userProfile.location ?? "",
      locationKm: userProfile.location ?? "",
      followers: userProfile.followersCount ?? (profile?.followers ?? 0),
      following: userProfile.followingCount ?? (profile?.following ?? 0),
    })
    setProfileLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, updateProfile, userProfile, dataUpdatedAt, isFetchedAfterMount, isError, error])

  // Derive the viewer- and locale-dependent fields separately, so a language
  // or user change reformats `joined` and recomputes `owner` without
  // reapplying cached server fields (which could overwrite later edits).
  useEffect(() => {
    if (!userProfile) return
    const joinedDate = userProfile.createdAt
      ? new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en-US", {
          month: "long",
          year: "numeric",
        }).format(new Date(userProfile.createdAt))
      : (profile?.joined ?? "")

    updateProfile(handle, {
      owner: !!user && userProfile.id === user.id,
      joined: joinedDate,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, language, updateProfile, user?.id, userProfile])

  // Reflect whether the signed-in user already follows this profile.
  useEffect(() => {
    if (isOwner || !user || !targetUserId) {
      setFollowing(false)
      return
    }

    let active = true
    fetchFollowStatus(targetUserId)
      .then((status) => {
        if (active && !followTouchedRef.current) setFollowing(status.following)
      })
      .catch(() => {
        if (active && !followTouchedRef.current) setFollowing(false)
      })

    return () => {
      active = false
    }
  }, [isOwner, targetUserId, user])

  useEffect(() => {
    if (!isOwner || tab !== "saved") return

    let active = true
    setPlansLoading(true)
    setPlansLoadFailed(false)

    fetchPlans()
      .then(({ plans }) => {
        if (!active) return
        const locale = language === "km" ? "km-KH" : "en-US"
        setSavedPlans(
          plans.map((plan) => ({
            id: plan.id,
            name: plan.title,
            stops: plan.items.length,
            updatedAt: new Intl.DateTimeFormat(locale, {
              month: "short",
              day: "numeric",
            }).format(new Date(plan.updatedAt)),
          })),
        )
      })
      .catch(() => {
        if (active) setPlansLoadFailed(true)
      })
      .finally(() => {
        if (active) setPlansLoading(false)
      })

    return () => {
      active = false
    }
  }, [isOwner, language, plansRetry, tab])

  if (!profile && profileLoading) {
    return <ProfileSkeleton />
  }

  if (missingProfile === handle || !profile) {
    return <NotFoundPage />
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col">
      <ProfileHeader
        profile={profile}
        postCount={posts.length}
        isOwner={isOwner}
        following={following}
        onEdit={() => setEditOpen(true)}
        onFollow={() => {
          if (!user) {
            openAuthDialog("login")
            return
          }
          if (!targetUserId || followingBusy) return

          followTouchedRef.current = true
          const previous = following
          setFollowing(!previous)
          setFollowingBusy(true)
          toggleFollow(targetUserId)
            .then((result) => {
              setFollowing(result.following)
              updateProfile(handle, { followers: result.followersCount })
            })
            .catch(() => {
              setFollowing(previous)
            })
            .finally(() => setFollowingBusy(false))
        }}
        onBack={() => navigate({ to: "/feed" })}
      />

      <div className="sticky top-[var(--header-h,4rem)] z-30 mt-4 border-b border-border bg-background/95 backdrop-blur">
        <div role="tablist" aria-label={t("profile.tabPosts")} className="flex gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "posts"}
            data-active={tab === "posts" ? "" : undefined}
            onClick={() => setTab("posts")}
            className={cn(tabTriggerClass, tab === "posts" && "text-foreground")}
          >
            {t("profile.tabPosts")}
          </button>
          {isOwner ? (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "saved"}
              data-active={tab === "saved" ? "" : undefined}
              onClick={() => setTab("saved")}
              className={cn(tabTriggerClass, tab === "saved" && "text-foreground")}
            >
              {t("profile.tabSaved")}{" "}
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] max-sm:hidden">
                {t("profile.onlyYou")}
              </Badge>
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 py-5 lg:grid-cols-[280px_1fr] lg:gap-6">
        <aside className="lg:sticky lg:top-[calc(var(--header-h,4rem)+2.75rem)] lg:self-start">
          <IntroCard profile={profile} />
        </aside>

        <div role="tabpanel" className="min-w-0">
          {!isOwner || tab === "posts" ? (
            posts.length > 0 ? (
              <div className="flex flex-col gap-3">
                {posts.map((post) => (
                  <FeedCard
                    key={post.id}
                    post={{
                      ...post,
                      author: {
                        ...post.author,
                        avatar: profile.avatar ?? post.author.avatar,
                      },
                    }}
                    variant="full"
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title={t("profile.emptyPostsTitle")}
                body={t("profile.emptyPostsBody")}
              />
            )
          ) : (
            <div className="flex flex-col gap-3">
              <Card className="flex items-center gap-2 rounded-xl border-border/70 bg-muted/40 p-3 text-sm text-muted-foreground">
                <LockKeyholeIcon aria-hidden="true" className="size-4 shrink-0" />
                {t("profile.privateNote")}
              </Card>
              {plansLoading ? (
                <p role="status" className="text-sm text-muted-foreground">
                  {t("profile.loadingPlans")}
                </p>
              ) : plansLoadFailed ? (
                <div role="alert" className="flex flex-col items-center gap-3 p-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    {t("profile.plansLoadError")}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPlansRetry((retry) => retry + 1)}
                  >
                    {t("profile.retry")}
                  </Button>
                </div>
              ) : savedPlans.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {savedPlans.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title={t("profile.emptyPlansTitle")}
                  body={t("profile.emptyPlansBody")}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {isOwner ? (
        <EditProfileDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          profile={profile}
        />
      ) : null}
    </div>
  )
}
