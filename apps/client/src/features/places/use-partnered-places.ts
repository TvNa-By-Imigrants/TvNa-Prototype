import { useQuery } from "@tanstack/react-query"

import { fetchPlaces } from "@/lib/places-api"
import { placeKeys } from "./keys"

/**
 * Partnered places for the home screen. Requests a small promo list and
 * returns every item the server sends; the page renders them all without a
 * client-side slice.
 */
export function usePartneredPlaces(limit: number) {
  return useQuery({
    queryKey: placeKeys.partnered(limit),
    queryFn: () => fetchPlaces({ is_partnered: true, limit }),
  })
}
