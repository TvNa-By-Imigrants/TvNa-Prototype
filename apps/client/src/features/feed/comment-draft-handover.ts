import { useLayoutEffect } from "react"

import { useOptionalPermissions } from "@/lib/permissions"
import { adoptSignedOutDrafts } from "./comment-draft-store"

/**
 * Gives signed-out comment drafts to whoever signs in, the moment the session
 * changes. Mounted once at the app root so it works on pages without comments;
 * waiting for a comment dialog would let a later user receive them.
 */
export function CommentDraftHandover() {
  const userId = useOptionalPermissions()?.user?.id ?? null

  // A layout effect, so a signed-out draft never paints as empty.
  useLayoutEffect(() => {
    if (userId) adoptSignedOutDrafts(userId)
  }, [userId])

  return null
}
