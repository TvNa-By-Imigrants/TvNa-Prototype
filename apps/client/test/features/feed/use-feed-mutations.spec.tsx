import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { feedKeys, useCreateComment } from "@/features/feed"
import { createComment } from "@/lib/comments-api"

vi.mock("@/lib/comments-api", () => ({
  createComment: vi.fn(),
}))

const mockedCreateComment = vi.mocked(createComment)

const comment = {
  id: "c1",
  postId: "post-a",
  text: "Hello",
  author: { id: "u1", name: "Dara", avatar: null },
  createdAt: "2026-01-01T00:00:00.000Z",
}

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  const invalidate = vi
    .spyOn(queryClient, "invalidateQueries")
    .mockResolvedValue(undefined)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { invalidate, wrapper }
}

describe("useCreateComment", () => {
  beforeEach(() => vi.clearAllMocks())

  it("calls createComment with the submitted post id and text", async () => {
    mockedCreateComment.mockResolvedValue(comment)
    const { wrapper } = setup()
    const { result } = renderHook(() => useCreateComment(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ postId: "post-a", text: "Hello" })
    })

    expect(mockedCreateComment).toHaveBeenCalledWith("post-a", "Hello")
  })

  it("invalidates the submitted post's comments and the community prefix on success", async () => {
    mockedCreateComment.mockResolvedValue(comment)
    const onSuccess = vi.fn()
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(() => useCreateComment({ onSuccess }), {
      wrapper,
    })

    await act(async () => {
      await result.current.mutateAsync({ postId: "post-a", text: "Hello" })
    })

    expect(onSuccess).toHaveBeenCalledWith(comment)
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: feedKeys.postComments("post-a"),
    })
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: feedKeys.communityPostsAll,
    })
  })

  it("does not invalidate on failure and reports the error", async () => {
    const error = new Error("boom")
    mockedCreateComment.mockRejectedValue(error)
    const onError = vi.fn()
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(() => useCreateComment({ onError }), {
      wrapper,
    })

    await act(async () => {
      await result.current.mutateAsync({ postId: "post-a", text: "Hello" }).catch(() => {})
    })

    expect(onError).toHaveBeenCalledWith(error)
    expect(invalidate).not.toHaveBeenCalled()
  })
})
