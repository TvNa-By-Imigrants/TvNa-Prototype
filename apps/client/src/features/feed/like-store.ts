import { useSyncExternalStore } from "react"

/**
 * Like overrides shared by every surface (feed, home, profile). Module-level
 * because FeedCard renders without a QueryClientProvider. Entries are keyed by
 * viewer and post, so one viewer never sees another's liked state.
 */
export type LikeOverride = {
  liked: boolean
  /** Server-confirmed count. Absent while a toggle is still optimistic. */
  likesCount?: number
}

type Overrides = Readonly<Record<string, LikeOverride>>

let overrides: Overrides = {}
// In-flight toggles. Not part of the snapshot: nothing renders from it.
const pending = new Set<string>()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getOverrides = () => overrides

export function useLikeOverrides() {
  return useSyncExternalStore(subscribe, getOverrides)
}

export function likeKey(viewerId: string | null, postId: string) {
  return `${viewerId ?? ""}:${postId}`
}

export function getLikeOverride(key: string): LikeOverride | undefined {
  return overrides[key]
}

/** Passing undefined removes the override. */
export function setLikeOverride(key: string, override: LikeOverride | undefined) {
  const next = { ...overrides }
  if (override) next[key] = override
  else delete next[key]
  overrides = next
  listeners.forEach((listener) => listener())
}

/** Returns false if this toggle is already in flight. */
export function startLike(key: string) {
  if (pending.has(key)) return false
  pending.add(key)
  return true
}

export function finishLike(key: string) {
  pending.delete(key)
}

/** For test isolation. */
export function resetLikes() {
  overrides = {}
  pending.clear()
  listeners.forEach((listener) => listener())
}
