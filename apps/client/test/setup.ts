import { afterEach } from "vitest"
import { resetLikes } from "@/features/feed/like-store"

// The like store outlives a render, so clear it between tests.
afterEach(() => {
  resetLikes()
})
