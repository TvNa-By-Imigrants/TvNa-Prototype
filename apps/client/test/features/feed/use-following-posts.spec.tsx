import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { feedKeys, useFollowingPosts } from "@/features/feed"
import { fetchFollowingPosts } from "@/lib/posts-api"

vi.mock("@/lib/posts-api", () => ({
  fetchFollowingPosts: vi.fn(),
}))

const mockedFetchFollowingPosts = vi.mocked(fetchFollowingPosts)

function page() {
  return {
    items: [],
    posts: [],
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 0,
  }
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

describe("useFollowingPosts", () => {
  beforeEach(() => vi.clearAllMocks())

  it("stays disabled and makes no request without a user", () => {
    const { wrapper } = setup()
    const { result } = renderHook(() => useFollowingPosts(null), { wrapper })

    expect(result.current.fetchStatus).toBe("idle")
    expect(mockedFetchFollowingPosts).not.toHaveBeenCalled()
  })

  it("requests following posts with the fixed parameters and no user id", async () => {
    mockedFetchFollowingPosts.mockResolvedValue(page())
    const { wrapper } = setup()
    const { result } = renderHook(() => useFollowingPosts("user-1"), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchFollowingPosts).toHaveBeenCalledTimes(1)
    expect(mockedFetchFollowingPosts).toHaveBeenCalledWith({ page: 1, limit: 20 })
  })

  it("stores each user's following posts under distinct cache entries", async () => {
    mockedFetchFollowingPosts.mockResolvedValue(page())
    const { queryClient, wrapper } = setup()
    const { rerender } = renderHook(
      ({ userId }: { userId: string | null }) => useFollowingPosts(userId),
      { wrapper, initialProps: { userId: "user-1" as string | null } },
    )

    await waitFor(() => expect(mockedFetchFollowingPosts).toHaveBeenCalledTimes(1))
    expect(queryClient.getQueryData(feedKeys.followingPosts("user-1"))).toBeDefined()

    rerender({ userId: "user-2" })

    await waitFor(() => expect(mockedFetchFollowingPosts).toHaveBeenCalledTimes(2))
    expect(queryClient.getQueryData(feedKeys.followingPosts("user-2"))).toBeDefined()
  })
})
