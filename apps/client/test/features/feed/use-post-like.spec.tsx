import type { ReactNode } from "react"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "sonner"

import { usePostLike } from "@/features/feed"
import { LanguageProvider } from "@/i18n"
import { ApiRequestError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { useOptionalPermissions } from "@/lib/permissions"
import { togglePostLike } from "@/lib/posts-api"

const permissionsState = vi.hoisted(() => ({ user: null as { id: string } | null }))

vi.mock("@/lib/permissions", () => ({
  useOptionalPermissions: () =>
    permissionsState.user ? { user: permissionsState.user } : null,
}))
vi.mock("@/lib/posts-api", () => ({ togglePostLike: vi.fn() }))
vi.mock("@/lib/auth-dialog", () => ({ openAuthDialog: vi.fn() }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const mockedTogglePostLike = vi.mocked(togglePostLike)
const mockedOpenAuthDialog = vi.mocked(openAuthDialog)
const mockedToastError = vi.mocked(toast.error)

function wrapper({ children }: { children: ReactNode }) {
  return <LanguageProvider>{children}</LanguageProvider>
}

beforeEach(() => {
  localStorage.setItem("tvna-language", "en")
  vi.clearAllMocks()
  permissionsState.user = null
  mockedTogglePostLike.mockReset()
})

describe("usePostLike", () => {
  it("returns the server liked value when there is no override", () => {
    const { result } = renderHook(() => usePostLike(), { wrapper })

    expect(result.current.liked("p1", false)).toBe(false)
    expect(result.current.liked("p1", true)).toBe(true)
  })

  it("derives the count from the server liked and likes when there is no override", () => {
    const { result } = renderHook(() => usePostLike(), { wrapper })

    expect(result.current.likesCount("p1", false, 10)).toBe(10)
    expect(result.current.likesCount("p1", true, 10)).toBe(10)
    expect(result.current.likesCount("p1", true, 0)).toBe(0)
  })

  it("optimistically flips liked and calls togglePostLike", async () => {
    mockedTogglePostLike.mockResolvedValue({ id: "p1", liked: true, likesCount: 11 })
    const { result } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p1", false)
    })

    expect(result.current.liked("p1", false)).toBe(true)
    expect(mockedTogglePostLike).toHaveBeenCalledWith("p1")
    await waitFor(() =>
      expect(result.current.likesCount("p1", false, 10)).toBe(11),
    )
  })

  it("reconciles to the server response when it differs from the optimistic value", async () => {
    // Optimistic says liked + count 11; the server says liked=false, count 0.
    mockedTogglePostLike.mockResolvedValue({ id: "p1", liked: false, likesCount: 0 })
    const { result } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p1", false)
    })

    expect(result.current.liked("p1", false)).toBe(true)
    await waitFor(() => expect(result.current.liked("p1", false)).toBe(false))
    expect(result.current.likesCount("p1", false, 10)).toBe(0)
  })

  it("rolls back and shows feed.likeFailed on a non-auth failure", async () => {
    mockedTogglePostLike.mockRejectedValue(new Error("boom"))
    const { result } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p1", false)
    })
    expect(result.current.liked("p1", false)).toBe(true)

    await waitFor(() => expect(result.current.liked("p1", false)).toBe(false))
    expect(mockedToastError).toHaveBeenCalledWith(
      "Could not update like status. Please try again.",
    )
    expect(mockedOpenAuthDialog).not.toHaveBeenCalled()
  })

  it("rolls back and opens the login dialog on a 401", async () => {
    mockedTogglePostLike.mockRejectedValue(
      new ApiRequestError("Unauthorized", "UNAUTHORIZED", 401),
    )
    const { result } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p1", false)
    })

    await waitFor(() => expect(result.current.liked("p1", false)).toBe(false))
    expect(mockedOpenAuthDialog).toHaveBeenCalledWith("login")
    expect(mockedToastError).not.toHaveBeenCalled()
  })

  it("sends one toggle for a rapid double tap while a toggle is pending", async () => {
    let resolveLike!: (value: { id: string; liked: boolean; likesCount: number }) => void
    mockedTogglePostLike.mockImplementation(
      () => new Promise((resolve) => { resolveLike = resolve }),
    )
    const { result } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p1", false)
      result.current.toggle("p1", false)
    })

    expect(mockedTogglePostLike).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveLike({ id: "p1", liked: true, likesCount: 1 })
    })
  })

  it("ignores an override created by a different viewer", async () => {
    permissionsState.user = { id: "user-a" }
    mockedTogglePostLike.mockResolvedValue({ id: "p1", liked: true, likesCount: 1 })
    const { result, rerender } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p1", false)
    })
    await waitFor(() => expect(result.current.liked("p1", false)).toBe(true))

    // Switch to viewer B; A's override must be ignored.
    permissionsState.user = { id: "user-b" }
    rerender()

    expect(result.current.liked("p1", false)).toBe(false)
  })

  it("keeps a viewer's like across a switch away and back", async () => {
    permissionsState.user = { id: "user-a" }
    mockedTogglePostLike.mockResolvedValue({ id: "p9", liked: true, likesCount: 8 })
    const { result, rerender } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p9", false)
    })
    await waitFor(() => expect(result.current.likesCount("p9", false, 3)).toBe(8))

    permissionsState.user = { id: "user-b" }
    rerender()
    expect(result.current.liked("p9", false)).toBe(false)
    expect(result.current.likesCount("p9", false, 3)).toBe(3)

    permissionsState.user = { id: "user-a" }
    rerender()
    expect(result.current.liked("p9", false)).toBe(true)
    expect(result.current.likesCount("p9", false, 3)).toBe(8)
  })

  it("rolls back to the previously confirmed like, not to the server prop", async () => {
    mockedTogglePostLike
      .mockResolvedValueOnce({ id: "p10", liked: true, likesCount: 8 })
      .mockRejectedValueOnce(new Error("boom"))
    const { result } = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      result.current.toggle("p10", false)
    })
    await waitFor(() => expect(result.current.likesCount("p10", false, 3)).toBe(8))
    act(() => {
      result.current.toggle("p10", false)
    })
    await waitFor(() => expect(mockedToastError).toHaveBeenCalled())

    expect(result.current.liked("p10", false)).toBe(true)
    expect(result.current.likesCount("p10", false, 3)).toBe(8)
  })

  it("shares a like between two surfaces, for the same viewer only", async () => {
    permissionsState.user = { id: "user-a" }
    mockedTogglePostLike.mockResolvedValue({ id: "p11", liked: true, likesCount: 4 })
    const feed = renderHook(() => usePostLike(), { wrapper })
    const home = renderHook(() => usePostLike(), { wrapper })

    act(() => {
      feed.result.current.toggle("p11", false)
      // The second surface cannot double-toggle while the first is in flight.
      home.result.current.toggle("p11", false)
    })

    expect(home.result.current.liked("p11", false)).toBe(true)
    await waitFor(() => expect(home.result.current.likesCount("p11", false, 3)).toBe(4))
    expect(mockedTogglePostLike).toHaveBeenCalledTimes(1)

    // A surface mounted later sees it too.
    const profile = renderHook(() => usePostLike(), { wrapper })
    expect(profile.result.current.liked("p11", false)).toBe(true)

    permissionsState.user = { id: "user-b" }
    profile.rerender()
    expect(profile.result.current.liked("p11", false)).toBe(false)
  })
})
