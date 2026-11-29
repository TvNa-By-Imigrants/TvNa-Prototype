import { createFileRoute, Navigate } from "@tanstack/react-router"

import { NotFoundPage } from "@/components/page"
import { useProfileContext } from "@/lib/profile-context"

export const Route = createFileRoute("/profile/")({
  component: ProfileIndexRoute,
})

function ProfileIndexRoute() {
  const { getOwnerProfile } = useProfileContext()
  const owner = getOwnerProfile()

  if (!owner) {
    return <NotFoundPage />
  }

  return <Navigate to="/profile/$handle" params={{ handle: owner.handle }} replace />
}
