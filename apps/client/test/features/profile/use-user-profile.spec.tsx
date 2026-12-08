import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { profileKeys, useUserProfile } from "@/features/profile"
import { fetchUserProfile } from "@/lib/users-api"

vi.mock("@/lib/users-api", () => ({
  fetchUserProfile: vi.fn(),
}))

const mockedFetchUserProfile = vi.mocked(fetchUserProfile)

const user = {
  id: "u1",
  name: "Dara",
  handle: "dara",
  createdAt: "2026-01-01T00:00:00.000Z",
}

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { queryClient, wrapper }
}

describe("useUserProfile", () => {
  beforeEach(() => vi.clearAllMocks())

  it("fetches by handle and caches under the by-handle key", async () => {
    mockedFetchUserProfile.mockResolvedValue(user)
    const { queryClient, wrapper } = setup()
    const { result } = renderHook(() => useUserProfile("dara"), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchUserProfile).toHaveBeenCalledWith("dara")
    expect(queryClient.getQueryData(profileKeys.byHandle("dara"))).toEqual(user)
  })

  it("stores each handle's profile under its own cache entry", async () => {
    mockedFetchUserProfile.mockResolvedValue(user)
    const { queryClient, wrapper } = setup()
    const { rerender } = renderHook(
      ({ handle }: { handle: string }) => useUserProfile(handle),
      { wrapper, initialProps: { handle: "dara" } },
    )

    await waitFor(() => expect(mockedFetchUserProfile).toHaveBeenCalledTimes(1))
    expect(queryClient.getQueryData(profileKeys.byHandle("dara"))).toBeDefined()
    expect(queryClient.getQueryData(profileKeys.byHandle("sophea"))).toBeUndefined()

    rerender({ handle: "sophea" })

    await waitFor(() => expect(mockedFetchUserProfile).toHaveBeenCalledTimes(2))
    expect(queryClient.getQueryData(profileKeys.byHandle("sophea"))).toBeDefined()
  })

  it("does not retry a failed request", async () => {
    mockedFetchUserProfile.mockRejectedValue(new Error("boom"))
    const { wrapper } = setup()
    const { result } = renderHook(() => useUserProfile("dara"), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(mockedFetchUserProfile).toHaveBeenCalledTimes(1)
  })
})
