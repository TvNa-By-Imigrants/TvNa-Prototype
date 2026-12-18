import { useSyncExternalStore } from "react"

/**
 * Unsent comment text and in-flight submits. Kept outside React so they survive
 * the comment dialog unmounting (Home swaps cards for skeletons while the
 * session changes). Keyed by "ownerId:postId"; the owner is empty while signed
 * out.
 */
type CommentDraftState = {
  drafts: Readonly<Record<string, string>>
  pending: ReadonlySet<string>
}

const emptyState: CommentDraftState = { drafts: {}, pending: new Set() }

let state = emptyState
const listeners = new Set<() => void>()

function setState(next: CommentDraftState) {
  state = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useCommentDrafts() {
  return useSyncExternalStore(subscribe, () => state)
}

export function commentDraftKey(ownerId: string | null, postId: string) {
  return `${ownerId ?? ""}:${postId}`
}

export function setCommentDraft(key: string, text: string) {
  const drafts = { ...state.drafts }
  if (text) drafts[key] = text
  else delete drafts[key]
  setState({ ...state, drafts })
}

/**
 * Moves text typed while signed out to the user who has now signed in. If that
 * user already had a draft on the same post, the signed-out text overwrites it:
 * it is the newest thing typed.
 */
export function adoptSignedOutDrafts(ownerId: string) {
  const signedOut = Object.keys(state.drafts).filter((key) => key.startsWith(":"))
  if (!signedOut.length) return
  const drafts = { ...state.drafts }
  for (const key of signedOut) {
    drafts[`${ownerId}${key}`] = drafts[key]!
    delete drafts[key]
  }
  setState({ ...state, drafts })
}

/** Returns false if this draft already has a submit in flight. */
export function startCommentSubmit(key: string) {
  if (state.pending.has(key)) return false
  setState({ ...state, pending: new Set(state.pending).add(key) })
  return true
}

export function finishCommentSubmit(key: string, sentText: string, posted: boolean) {
  const pending = new Set(state.pending)
  pending.delete(key)
  const drafts = { ...state.drafts }
  // Keep anything typed while the request was in flight.
  if (posted && drafts[key]?.trim() === sentText) delete drafts[key]
  setState({ drafts, pending })
}

/** For test isolation. */
export function resetCommentDrafts() {
  setState(emptyState)
}
