import { useInfiniteQuery } from "@tanstack/react-query"

import { fetchPlaces } from "@/lib/places-api"
import { placeKeys } from "./keys"

const PAGE_SIZE = 8

export type UsePlacesOptions = {
  /** Free-text search query, already debounced by the caller. */
  q?: string
  /** Selected category id; undefined means no category filter. */
  category_id?: string
}

/**
 * The searchable, categorised place list (infinite query). Callers flatten
 * the returned pages and derive `totalCount` from the first page; the next
 * page is available while `lastPage.page < lastPage.totalPages`.
 */
export function usePlaces({ q, category_id }: UsePlacesOptions) {
  return useInfiniteQuery({
    queryKey: placeKeys.list({ q, category_id }),
    queryFn: ({ pageParam = 1 }) =>
      fetchPlaces({ q, category_id, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
  })
}
