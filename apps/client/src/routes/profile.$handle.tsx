import { createFileRoute } from "@tanstack/react-router"

import { NotFoundPage, ProfilePage } from "@/components/page"
import { useProfileContext } from "@/lib/profile-context"

export const Route = createFileRoute("/profile/$handle")({
  component: ProfileRoute,
})

function ProfileRoute() {
  const { handle } = Route.useParams()
  const { getProfile } = useProfileContext()

  if (!handle || !getProfile(handle)) {
    return <NotFoundPage />
  }

  return <ProfilePage handle={handle} />
}
