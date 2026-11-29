import { createFileRoute, Navigate } from "@tanstack/react-router"

import { OWNER_HANDLE } from "@/types/profile"
import { usePermissions } from "@/lib/permissions"

export const Route = createFileRoute("/profile/")({
  component: ProfileIndexRoute,
})

function ProfileIndexRoute() {
  const { user } = usePermissions()
  const targetHandle = user?.handle ?? user?.id ?? OWNER_HANDLE

  return <Navigate to="/profile/$handle" params={{ handle: targetHandle }} replace />
}
