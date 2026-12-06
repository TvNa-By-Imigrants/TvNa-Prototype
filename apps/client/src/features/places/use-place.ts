import { useQuery } from "@tanstack/react-query"

import { fetchPlaceById } from "@/lib/places-api"
import { placeKeys } from "./keys"

/**
 * A single place by id, as shown on the map page. Pass `undefined` to keep
 * the query disabled and issue no request.
 */
export function usePlace(placeId: string | undefined) {
  return useQuery({
    queryKey: placeKeys.detail(placeId),
    queryFn: () => {
      // Guard narrows `string | undefined` to `string`; unreachable in practice
      // because the query is disabled when the id is absent.
      if (!placeId) {
        throw new Error("usePlace query ran without a place id")
      }
      return fetchPlaceById(placeId)
    },
    enabled: Boolean(placeId),
  })
}
