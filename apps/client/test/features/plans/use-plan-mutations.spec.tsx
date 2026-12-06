import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { planKeys, useDeletePlan, useOpenPlan, useSavePlan } from "@/features/plans"
import {
  createPlan,
  deletePlan,
  fetchPlanById,
  updatePlan,
} from "@/lib/plans-api"

vi.mock("@/lib/plans-api", () => ({
  createPlan: vi.fn(),
  deletePlan: vi.fn(),
  fetchPlanById: vi.fn(),
  fetchPlans: vi.fn(),
  updatePlan: vi.fn(),
}))

const plan = { id: "plan-1", title: "Trip" } as never

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  const invalidate = vi.spyOn(queryClient, "invalidateQueries")
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { invalidate, wrapper }
}

describe("plan mutation hooks", () => {
  beforeEach(() => vi.clearAllMocks())

  it("useSavePlan creates when id is null, updates otherwise, and invalidates plans", async () => {
    vi.mocked(createPlan).mockResolvedValue(plan)
    vi.mocked(updatePlan).mockResolvedValue(plan)
    const onSuccess = vi.fn()
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(() => useSavePlan({ onSuccess }), { wrapper })

    result.current.mutate({ id: null, input: { title: "Trip" } as never })
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(plan))
    expect(createPlan).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: planKeys.all })

    result.current.mutate({ id: "plan-1", input: { title: "Trip" } as never })
    await waitFor(() => expect(updatePlan).toHaveBeenCalledWith("plan-1", { title: "Trip" }))
  })

  it("useSavePlan forwards errors and does not invalidate", async () => {
    vi.mocked(createPlan).mockRejectedValue(new Error("boom"))
    const onError = vi.fn()
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(() => useSavePlan({ onError }), { wrapper })

    result.current.mutate({ id: null, input: {} as never })
    await waitFor(() => expect(onError).toHaveBeenCalled())
    expect(invalidate).not.toHaveBeenCalled()
  })

  it("useDeletePlan passes the deleted id to onSuccess and invalidates plans", async () => {
    vi.mocked(deletePlan).mockResolvedValue(undefined)
    const onSuccess = vi.fn()
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(() => useDeletePlan({ onSuccess }), { wrapper })

    result.current.mutate("plan-1")
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("plan-1"))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: planKeys.all })
  })

  it("useOpenPlan loads a plan without invalidating the cache", async () => {
    vi.mocked(fetchPlanById).mockResolvedValue(plan)
    const onSuccess = vi.fn()
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(() => useOpenPlan({ onSuccess }), { wrapper })

    result.current.mutate("plan-1")
    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(invalidate).not.toHaveBeenCalled()
  })
})
