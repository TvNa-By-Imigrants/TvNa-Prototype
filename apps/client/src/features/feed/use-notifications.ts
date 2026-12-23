import { useQuery } from "@tanstack/react-query"

import { fetchNotifications } from "@/lib/notifications-api"
import { feedKeys } from "./keys"

/**
 * Personal notifications for a signed-in user. Pass `null` to keep the query
 * disabled and issue no request.
 */
export function useNotifications(userId: string | null) {
  return useQuery({
    queryKey: feedKeys.notifications(userId),
    queryFn: fetchNotifications,
    enabled: userId !== null,
  })
}
