import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { feedKeys, useCommunityPosts } from "@/features/feed"
import { fetchPosts } from "@/lib/posts-api"

vi.mock("@/lib/posts-api", () => ({
  fetchPosts: vi.fn(),
}))

const mockedFetchPosts = vi.mocked(fetchPosts)

function page(page: number, totalPages: number) {
  return {
    items: [],
    posts: [],
    total: 0,
    page,
    limit: 10,
    totalPages,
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

describe("useCommunityPosts", () => {
  beforeEach(() => vi.clearAllMocks())

  it("fetches page 1 with limit 10", async () => {
    mockedFetchPosts.mockResolvedValue(page(1, 1))
    const { wrapper } = setup()
    const { result } = renderHook(
      () => useCommunityPosts({ enabled: true, userId: "user-1" }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 10 })
  })

  it("fetches the next page while another page remains", async () => {
    mockedFetchPosts
      .mockResolvedValueOnce(page(1, 2))
      .mockResolvedValueOnce(page(2, 2))
    const { wrapper } = setup()
    const { result } = renderHook(
      () => useCommunityPosts({ enabled: true, userId: "user-1" }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.hasNextPage).toBe(true)

    await act(async () => {
      await result.current.fetchNextPage()
    })

    await waitFor(() => expect(mockedFetchPosts).toHaveBeenCalledTimes(2))
    expect(mockedFetchPosts).toHaveBeenLastCalledWith({ page: 2, limit: 10 })
    expect(result.current.hasNextPage).toBe(false)
  })

  it("does not fetch while disabled", () => {
    const { wrapper } = setup()
    renderHook(() => useCommunityPosts({ enabled: false, userId: "user-1" }), {
      wrapper,
    })

    expect(mockedFetchPosts).not.toHaveBeenCalled()
  })

  it("stores each viewer's posts under its own cache entry", async () => {
    mockedFetchPosts.mockResolvedValue(page(1, 1))
    const { queryClient, wrapper } = setup()
    const { result, rerender } = renderHook(
      ({ userId }: { userId: string | null }) =>
        useCommunityPosts({ enabled: true, userId }),
      { wrapper, initialProps: { userId: "user-1" as string | null } },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(
      queryClient.getQueryData(feedKeys.communityPosts("user-1")),
    ).toBeDefined()
    expect(
      queryClient.getQueryData(feedKeys.communityPosts("user-2")),
    ).toBeUndefined()

    rerender({ userId: "user-2" })

    await waitFor(() => expect(mockedFetchPosts).toHaveBeenCalledTimes(2))
    expect(
      queryClient.getQueryData(feedKeys.communityPosts("user-2")),
    ).toBeDefined()
  })

  it("uses the guest key when the viewer is anonymous", async () => {
    mockedFetchPosts.mockResolvedValue(page(1, 1))
    const { queryClient, wrapper } = setup()

    renderHook(() => useCommunityPosts({ enabled: true, userId: null }), {
      wrapper,
    })

    await waitFor(() => expect(mockedFetchPosts).toHaveBeenCalledTimes(1))
    expect(
      queryClient.getQueryData(feedKeys.communityPosts(null)),
    ).toBeDefined()
  })
})
