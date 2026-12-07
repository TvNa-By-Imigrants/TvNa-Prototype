/**
 * Query keys for the plans feature. Always reference these instead of
 * writing raw arrays so cache invalidation can't drift out of sync.
 */
export const planKeys = {
  all: ["plans"] as const,
  /**
   * A tokenized public plan. Kept outside the `["plans"]` prefix: the response
   * is viewer-independent and must not be touched by saved-plan invalidation.
   */
  shared: (token: string) => ["shared-plan", token] as const,
}
