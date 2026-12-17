import { useEffect, useRef, useState } from "react"
import { useNavigate } from "@tanstack/react-router"

import { NotFoundPage } from "@/components/page/not-found"
import { ProfileSkeleton } from "./profile-skeleton"
import { toFeedPost, type FeedPost } from "@/data"
import { normalizeHandle, type SavedPlan } from "@/types/profile"
import { useLanguage } from "@/i18n"
import { useUserProfile } from "@/features/profile"
import { openAuthDialog } from "@/lib/auth-dialog"
import { ApiRequestError } from "@/lib/api"
import { fetchPlans } from "@/lib/plans-api"
import { fetchFollowStatus, toggleFollow } from "@/lib/follows-api"
import { fetchPosts } from "@/lib/posts-api"
import { usePermissions } from "@/lib/permissions"
import { useProfileContext } from "@/lib/profile-context"

import { EditProfileDialog } from "./edit-profile-dialog"
import { ProfileHeader } from "./profile-header"
import { ProfileIntroCard } from "./profile-intro-card"
import { ProfilePostList } from "./profile-post-list"
import { ProfileSavedPlans } from "./profile-saved-plans"
import { ProfileTabs, type ProfileTab } from "./profile-tabs"

export type ProfilePageProps = {
  handle: string
}

export function ProfilePage({ handle }: ProfilePageProps) {
  const { language } = useLanguage()
  const navigate = useNavigate()
  const { user } = usePermissions()
  const { getProfile, updateProfile } = useProfileContext()
  const [tab, setTab] = useState<ProfileTab>("posts")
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
  // Primitive snapshots of the cached profile, so effects depend on values
  // rather than on the `profile` object (new on every store write).
  const hasCachedProfile = profile !== undefined
  const cachedFollowers = profile?.followers ?? 0
  const cachedFollowing = profile?.following ?? 0
  const fallbackJoined = profile?.joined ?? ""
  const viewerId = user?.id
  const [profileLoading, setProfileLoading] = useState(!profile)
  const {
    data: userProfile,
    dataUpdatedAt,
    isFetchedAfterMount,
    isError,
    error,
    errorUpdatedAt,
  } = useUserProfile(handle)
  // Tracks the last dataUpdatedAt applied per handle so cached data is not
  // reapplied on a language/user change or when revisiting a handle.
  const appliedAtByHandleRef = useRef(new Map<string, number>())
  // Tracks the last errorUpdatedAt logged per handle, so a store write that
  // re-runs the apply effect does not log the same failed fetch again.
  const loggedErrorAtByHandleRef = useRef(new Map<string, number>())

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
    // Intentionally handle-only: `getProfile` changes identity on every
    // profile-store write (follow count, edits, server apply). Re-running this
    // reset then would clear the tab, follow state and targetUserId mid-session.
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
      if (!hasCachedProfile) setProfileLoading(true)
      return
    }

    if (isError) {
      if (error instanceof ApiRequestError && error.statusCode === 404) {
        setMissingProfile(handle)
      } else {
        if (loggedErrorAtByHandleRef.current.get(handle) !== errorUpdatedAt) {
          loggedErrorAtByHandleRef.current.set(handle, errorUpdatedAt)
          console.error("Could not load the profile", error)
        }
        setMissingProfile(handle)
      }
      setProfileLoading(false)
      return
    }

    if (!userProfile) {
      if (!hasCachedProfile) setProfileLoading(true)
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
      followers: userProfile.followersCount ?? cachedFollowers,
      following: userProfile.followingCount ?? cachedFollowing,
    })
    setProfileLoading(false)
  }, [
    handle,
    updateProfile,
    userProfile,
    dataUpdatedAt,
    isFetchedAfterMount,
    isError,
    error,
    errorUpdatedAt,
    hasCachedProfile,
    cachedFollowers,
    cachedFollowing,
  ])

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
      : fallbackJoined

    updateProfile(handle, {
      owner: viewerId !== undefined && userProfile.id === viewerId,
      joined: joinedDate,
    })
  }, [handle, language, updateProfile, viewerId, userProfile, fallbackJoined])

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

      <ProfileTabs tab={tab} isOwner={isOwner} onTabChange={setTab} />

      <div className="grid gap-5 py-5 lg:grid-cols-[280px_1fr] lg:gap-6">
        <aside className="lg:sticky lg:top-[calc(var(--header-h,4rem)+2.75rem)] lg:self-start">
          <ProfileIntroCard profile={profile} />
        </aside>

        <div role="tabpanel" className="min-w-0">
          {!isOwner || tab === "posts" ? (
            <ProfilePostList posts={posts} avatar={profile.avatar} />
          ) : (
            <ProfileSavedPlans
              loading={plansLoading}
              failed={plansLoadFailed}
              plans={savedPlans}
              onRetry={() => setPlansRetry((retry) => retry + 1)}
            />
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
