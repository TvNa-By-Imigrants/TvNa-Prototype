import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { feedKeys, useHomeFeed } from "@/features/feed"
import { fetchPosts } from "@/lib/posts-api"

vi.mock("@/lib/posts-api", () => ({
  fetchPosts: vi.fn(),
}))

const mockedFetchPosts = vi.mocked(fetchPosts)

function page() {
  return { items: [], posts: [], total: 0, page: 1, limit: 4, totalPages: 1 }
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

describe("useHomeFeed", () => {
  beforeEach(() => vi.clearAllMocks())

  it("fetches page 1 with limit 4 for a signed-in viewer", async () => {
    mockedFetchPosts.mockResolvedValue(page())
    const { wrapper } = setup()
    const { result } = renderHook(() => useHomeFeed("user-1"), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 4 })
  })

  it("still fetches for an anonymous viewer under the guest key", async () => {
    mockedFetchPosts.mockResolvedValue(page())
    const { queryClient, wrapper } = setup()
    const { result } = renderHook(() => useHomeFeed(null), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 4 })
    expect(queryClient.getQueryData(feedKeys.homeFeed(null))).toBeDefined()
  })

  it("stays disabled and makes no request while enabled is false", () => {
    mockedFetchPosts.mockResolvedValue(page())
    const { wrapper } = setup()
    const { result } = renderHook(
      () => useHomeFeed("user-1", { enabled: false }),
      { wrapper },
    )

    expect(result.current.fetchStatus).toBe("idle")
    expect(mockedFetchPosts).not.toHaveBeenCalled()
  })

  it("stores each viewer's feed under its own cache entry", async () => {
    mockedFetchPosts.mockResolvedValue(page())
    const { queryClient, wrapper } = setup()
    const { rerender } = renderHook(
      ({ userId }: { userId: string | null }) => useHomeFeed(userId),
      { wrapper, initialProps: { userId: "user-1" as string | null } },
    )

    await waitFor(() => expect(mockedFetchPosts).toHaveBeenCalledTimes(1))
    expect(queryClient.getQueryData(feedKeys.homeFeed("user-1"))).toBeDefined()
    expect(queryClient.getQueryData(feedKeys.homeFeed("user-2"))).toBeUndefined()

    rerender({ userId: "user-2" })

    await waitFor(() => expect(mockedFetchPosts).toHaveBeenCalledTimes(2))
    expect(queryClient.getQueryData(feedKeys.homeFeed("user-2"))).toBeDefined()
  })
})
