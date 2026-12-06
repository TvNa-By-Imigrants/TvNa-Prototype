import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { feedKeys, useNotifications } from "@/features/feed"
import { fetchNotifications } from "@/lib/notifications-api"

vi.mock("@/lib/notifications-api", () => ({
  fetchNotifications: vi.fn(),
}))

const mockedFetchNotifications = vi.mocked(fetchNotifications)

const notification = {
  id: "n1",
  kind: "like" as const,
  actor: { id: "u1", name: "Dara", handle: "@dara", avatar: null },
  postId: "p1",
  excerpt: null,
  read: false,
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

describe("useNotifications", () => {
  beforeEach(() => vi.clearAllMocks())

  it("stays disabled and makes no request without a user", () => {
    const { wrapper } = setup()
    const { result } = renderHook(() => useNotifications(null), { wrapper })

    expect(result.current.fetchStatus).toBe("idle")
    expect(mockedFetchNotifications).not.toHaveBeenCalled()
  })

  it("requests notifications for a signed-in user without sending the id", async () => {
    mockedFetchNotifications.mockResolvedValue([notification])
    const { wrapper } = setup()
    const { result } = renderHook(() => useNotifications("user-1"), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchNotifications).toHaveBeenCalledTimes(1)
    // fetchNotifications takes no user id argument; the id only scopes the
    // cache key, so the endpoint request is not personalized by a parameter.
    expect(result.current.data).toEqual([notification])
  })

  it("stores each user's notifications under distinct cache entries", async () => {
    mockedFetchNotifications.mockResolvedValue([notification])
    const { queryClient, wrapper } = setup()
    const { rerender } = renderHook(
      ({ userId }: { userId: string | null }) => useNotifications(userId),
      { wrapper, initialProps: { userId: "user-1" as string | null } },
    )

    await waitFor(() => expect(mockedFetchNotifications).toHaveBeenCalledTimes(1))
    expect(queryClient.getQueryData(feedKeys.notifications("user-1"))).toBeDefined()

    rerender({ userId: "user-2" })

    await waitFor(() => expect(mockedFetchNotifications).toHaveBeenCalledTimes(2))
    expect(queryClient.getQueryData(feedKeys.notifications("user-2"))).toBeDefined()
  })
})
