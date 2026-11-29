export const OWNER_HANDLE = "dara"

export type Profile = {
  handle: string
  /** Feed posts keep their original author handle after a rename. */
  sourceHandle: string
  owner?: boolean
  name: string
  avatar?: string
  verified?: boolean
  bio: string
  bioKm: string
  location: string
  locationKm: string
  joined: string
  followers: number
  following: number
}

export type SavedPlan = {
  id: string
  name: string
  stops: number
  updatedAt: string
}

export function normalizeHandle(handle: string): string {
  return handle.trim().replace(/^@/, "")
}
