import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { feedKeys, usePostComments } from "@/features/feed"
import { fetchComments } from "@/lib/comments-api"

vi.mock("@/lib/comments-api", () => ({
  fetchComments: vi.fn(),
}))

const mockedFetchComments = vi.mocked(fetchComments)

const comment = {
  id: "c1",
  postId: "post-1",
  text: "Hello",
  author: { id: "u1", name: "Dara", avatar: null },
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

describe("usePostComments", () => {
  beforeEach(() => vi.clearAllMocks())

  it("fetches comments for the active post", async () => {
    mockedFetchComments.mockResolvedValue([comment])
    const { wrapper } = setup()
    const { result } = renderHook(() => usePostComments("post-1"), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchComments).toHaveBeenCalledWith("post-1")
    expect(result.current.data).toEqual([comment])
  })

  it("stays disabled and makes no request for a null post id", () => {
    const { wrapper } = setup()
    const { result } = renderHook(() => usePostComments(null), { wrapper })

    expect(result.current.fetchStatus).toBe("idle")
    expect(mockedFetchComments).not.toHaveBeenCalled()
  })

  it("stores comments per post id under distinct cache entries", async () => {
    mockedFetchComments.mockResolvedValue([comment])
    const { queryClient, wrapper } = setup()
    const { rerender } = renderHook(
      ({ postId }: { postId: string | null }) => usePostComments(postId),
      { wrapper, initialProps: { postId: "post-1" as string | null } },
    )

    await waitFor(() => expect(mockedFetchComments).toHaveBeenCalledWith("post-1"))
    expect(queryClient.getQueryData(feedKeys.postComments("post-1"))).toBeDefined()

    rerender({ postId: "post-2" })

    await waitFor(() => expect(mockedFetchComments).toHaveBeenCalledWith("post-2"))
    expect(queryClient.getQueryData(feedKeys.postComments("post-2"))).toBeDefined()
  })
})
