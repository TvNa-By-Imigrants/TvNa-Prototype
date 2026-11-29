import { createFileRoute } from "@tanstack/react-router"
import { FeedPage } from "@/components/page"

export const Route = createFileRoute("/feed")({
  component: FeedPage,
})
