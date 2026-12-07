import { describe, expect, it } from "vitest"
import { QueryClient } from "@tanstack/react-query"

import { planKeys } from "@/features/plans"

describe("planKeys", () => {
  it("keeps the saved-plan list prefix", () => {
    expect(planKeys.all).toEqual(["plans"])
  })

  it("keys a shared plan by token with the existing tuple", () => {
    expect(planKeys.shared("share-token")).toEqual(["shared-plan", "share-token"])
    expect(planKeys.shared("a")).not.toEqual(planKeys.shared("b"))
  })

  it("keeps the shared key outside the plans prefix", async () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(planKeys.shared("share-token"), { id: "plan-1" })

    await queryClient.invalidateQueries({ queryKey: planKeys.all })

    expect(
      queryClient.getQueryState(planKeys.shared("share-token"))?.isInvalidated,
    ).toBe(false)
  })
})
