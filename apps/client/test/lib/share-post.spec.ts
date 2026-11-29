import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "sonner"

import { createPostShareUrl, sharePost } from "@/lib/share-post"
import type { FeedPost } from "@/data"

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const mockPost: FeedPost = {
  id: "post-test-1",
  title: "Test Post",
  description: "Test Description",
  image: "https://example.com/test.jpg",
  author: {
    name: "Tester",
    handle: "@tester",
  },
  stats: {
    likes: 15,
    comments: 3,
    views: 120,
  },
}

describe("share-post utility", () => {
  const originalNavigator = { ...globalThis.navigator }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    })
  })

  it("creates a well-formed share URL with post anchor", () => {
    const url = createPostShareUrl("post-123", "https://tovna24.com")
    expect(url).toBe("https://tovna24.com/feed#post-123")
  })

  it("calls navigator.share when available and returns share method", async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(globalThis, "navigator", {
      value: {
        ...originalNavigator,
        share: shareMock,
      },
      configurable: true,
      writable: true,
    })

    const result = await sharePost(mockPost, {
      url: "https://tovna24.com/feed#post-test-1",
    })

    expect(result).toEqual({ method: "share" })
    expect(shareMock).toHaveBeenCalledWith({
      title: "Test Post",
      text: "Test Description",
      url: "https://tovna24.com/feed#post-test-1",
    })
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("handles AbortError gracefully when user closes the share sheet without toast", async () => {
    const abortError = new Error("Share canceled")
    abortError.name = "AbortError"
    const shareMock = vi.fn().mockRejectedValue(abortError)
    Object.defineProperty(globalThis, "navigator", {
      value: {
        ...originalNavigator,
        share: shareMock,
      },
      configurable: true,
      writable: true,
    })

    const result = await sharePost(mockPost)
    expect(result).toEqual({ method: "aborted" })
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("falls back to clipboard and shows confirmation toast when navigator.share is unavailable", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(globalThis, "navigator", {
      value: {
        ...originalNavigator,
        share: undefined,
        clipboard: {
          writeText: writeTextMock,
        },
      },
      configurable: true,
      writable: true,
    })

    const result = await sharePost(mockPost, {
      url: "https://tovna24.com/feed#post-test-1",
      successToast: "Link copied!",
    })

    expect(result).toEqual({ method: "clipboard" })
    expect(writeTextMock).toHaveBeenCalledWith("https://tovna24.com/feed#post-test-1")
    expect(toast.success).toHaveBeenCalledWith("Link copied!")
  })

  it("falls back to clipboard and shows toast when navigator.share throws non-abort error", async () => {
    const shareMock = vi.fn().mockRejectedValue(new Error("Share not allowed"))
    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(globalThis, "navigator", {
      value: {
        ...originalNavigator,
        share: shareMock,
        clipboard: {
          writeText: writeTextMock,
        },
      },
      configurable: true,
      writable: true,
    })

    const result = await sharePost(mockPost, {
      url: "https://tovna24.com/feed#post-test-1",
    })

    expect(result).toEqual({ method: "clipboard" })
    expect(writeTextMock).toHaveBeenCalledWith("https://tovna24.com/feed#post-test-1")
    expect(toast.success).toHaveBeenCalled()
  })
})
