import { useQuery } from "@tanstack/react-query"

import { fetchPlans } from "@/lib/plans-api"
import { planKeys } from "./keys"

/** The signed-in user's saved plans. Pass `enabled: false` until auth is ready. */
export function usePlans(enabled: boolean) {
  return useQuery({
    queryKey: planKeys.all,
    queryFn: fetchPlans,
    enabled,
  })
}
