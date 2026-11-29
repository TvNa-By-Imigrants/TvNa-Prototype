import { createFileRoute, Navigate } from "@tanstack/react-router"

import { OWNER_HANDLE } from "@/types/profile"
import { useProfileContext } from "@/lib/profile-context"

export const Route = createFileRoute("/profile/")({
  component: ProfileIndexRoute,
})

function ProfileIndexRoute() {
  const { getOwnerProfile } = useProfileContext()
  const owner = getOwnerProfile()
  const targetHandle = owner?.handle ?? OWNER_HANDLE

  return <Navigate to="/profile/$handle" params={{ handle: targetHandle }} replace />
}
