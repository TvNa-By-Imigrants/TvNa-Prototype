/**
 * Query keys for the places feature. Always reference these instead of
 * writing raw arrays so cache invalidation can't drift out of sync.
 *
 * `["places", ...]` is a shared prefix: `partnered` (home screen) and `list`
 * (place page) both live under it, but they carry different parameter objects
 * so their full keys never collide. Nothing invalidates it today; the `all`
 * prefix is reserved for future use and would match both if invalidated.
 */

export const placeKeys = {
  /** Base prefix matching every places-list query. */
  all: ["places"] as const,
  /** Partnered places shown on the home screen. */
  partnered: (limit: number) =>
    ["places", { is_partnered: true, limit }] as const,
  /** Searchable / categorised place list (infinite query). */
  list: (filters: { q?: string; category_id?: string }) =>
    ["places", filters] as const,
  /** A single place by id, as used by the map page. */
  detail: (placeId: string | undefined) => ["place", placeId] as const,
}
