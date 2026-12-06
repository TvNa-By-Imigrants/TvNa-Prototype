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
    queryFn: () => fetchPlaceById(placeId as string),
    enabled: Boolean(placeId),
  })
}
