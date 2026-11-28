import { useEffect } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { openAuthDialog } from "@/lib/auth-dialog"

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  component: SignInEntry,
})

/**
 * The dialog is the only sign-in surface, so `/sign-in` has no page of its own.
 * Old links and session-expiry redirects land here, get the dialog, and return
 * to where they were.
 */
function SignInEntry() {
  useEffect(() => {
    openAuthDialog("login")
  }, [])

  return null
}
