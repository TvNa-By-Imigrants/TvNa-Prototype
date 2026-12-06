/**
 * Query keys for the plans feature. Always reference these instead of
 * writing raw arrays so cache invalidation can't drift out of sync.
 */
export const planKeys = {
  all: ["plans"] as const,
}
