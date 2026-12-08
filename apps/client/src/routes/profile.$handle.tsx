import { createFileRoute } from "@tanstack/react-router"

import { NotFoundPage, ProfilePage } from "@/components/page"

export const Route = createFileRoute("/profile/$handle")({
  component: ProfileRoute,
})

function ProfileRoute() {
  const { handle } = Route.useParams()

  if (!handle) {
    return <NotFoundPage />
  }

  return <ProfilePage key={handle} handle={handle} />
}
