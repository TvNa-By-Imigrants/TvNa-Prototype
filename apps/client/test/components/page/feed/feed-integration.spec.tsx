import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { toast } from "sonner"

import { FeedShell } from "@/components/page/feed/feed-shell"
import { LanguageProvider } from "@/i18n"
import { ApiRequestError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { fetchPosts, togglePostLike } from "@/lib/posts-api"

vi.mock("@/lib/posts-api", () => ({
  fetchPosts: vi.fn(),
  togglePostLike: vi.fn(),
}))

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock("@/lib/auth-dialog", () => ({
  openAuthDialog: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

const mockedFetchPosts = vi.mocked(fetchPosts)
const mockedTogglePostLike = vi.mocked(togglePostLike)
const mockedOpenAuthDialog = vi.mocked(openAuthDialog)

const mockPost1 = {
  id: "post-batch-1",
  userId: "user-1",
  title: "Batch 1: Riverside Morning",
  description: "Sunny morning walk along Sisowath Quay",
  image: "https://example.com/riverside.webp",
  photos: ["https://example.com/riverside.webp"],
  location: "Sisowath Quay",
  locationUrl: null,
  tags: ["#Riverside"],
  stats: {
    likes: 10,
    comments: 2,
    views: 100,
    shares: 1,
  },
  author: {
    id: "user-1",
    name: "Dara",
    handle: "@dara",
    avatar: "https://example.com/dara.webp",
    verified: true,
  },
  liked: false,
  createdAt: "2026-01-01T08:00:00.000Z",
  updatedAt: "2026-01-01T08:00:00.000Z",
}

const mockPost2 = {
  id: "post-batch-2",
  userId: "user-2",
  title: "Batch 2: Evening Hotpot",
  description: "Dinner with friends at Toul Kork",
  image: "https://example.com/hotpot.webp",
  photos: ["https://example.com/hotpot.webp"],
  location: "Toul Kork",
  locationUrl: null,
  tags: ["#Hotpot"],
  stats: {
    likes: 20,
    comments: 5,
    views: 250,
    shares: 2,
  },
  author: {
    id: "user-2",
    name: "Sophea",
    handle: "@sophea",
    avatar: "https://example.com/sophea.webp",
    verified: false,
  },
  liked: false,
  createdAt: "2026-01-01T18:00:00.000Z",
  updatedAt: "2026-01-01T18:00:00.000Z",
}

function renderFeedShell() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <FeedShell />
      </LanguageProvider>
    </QueryClientProvider>,
  )
}

describe("Feed Integration (SCRUM-46 / INT-401)", () => {
  let observerCallback: (entries: IntersectionObserverEntry[]) => void
  const originalNavigator = { ...globalThis.navigator }

  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()

    // Mock IntersectionObserver to allow manual triggering of infinite scroll
    class MockIntersectionObserver {
      constructor(callback: (entries: IntersectionObserverEntry[]) => void) {
        observerCallback = callback
      }
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    }

    Object.defineProperty(globalThis, "IntersectionObserver", {
      value: MockIntersectionObserver,
      configurable: true,
      writable: true,
    })
  })

  afterEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    })
  })

  it("fetches the initial batch of posts from /api/v1/posts and displays them", async () => {
    mockedFetchPosts.mockResolvedValueOnce({
      items: [mockPost1],
      posts: [mockPost1],
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 2,
    })

    renderFeedShell()

    expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 10 })
    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()
  })

  it("fetches subsequent post batches on infinite scroll intersection", async () => {
    mockedFetchPosts
      .mockResolvedValueOnce({
        items: [mockPost1],
        posts: [mockPost1],
        total: 2,
        page: 1,
        limit: 10,
        totalPages: 2,
      })
      .mockResolvedValueOnce({
        items: [mockPost2],
        posts: [mockPost2],
        total: 2,
        page: 2,
        limit: 10,
        totalPages: 2,
      })

    renderFeedShell()

    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()

    // Simulate infinite scroll sentinel intersecting viewport
    observerCallback([{ isIntersecting: true } as IntersectionObserverEntry])

    await waitFor(() => {
      expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 2, limit: 10 })
    })

    expect(await screen.findByText("Batch 2: Evening Hotpot")).toBeTruthy()
    // First post is still present (appended)
    expect(screen.getByText("Batch 1: Riverside Morning")).toBeTruthy()
  })

  it("sends like request to the API and updates state on success", async () => {
    const user = userEvent.setup()
    mockedFetchPosts.mockResolvedValueOnce({
      items: [mockPost1],
      posts: [mockPost1],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    })
    mockedTogglePostLike.mockResolvedValueOnce({
      id: "post-batch-1",
      liked: true,
      likesCount: 11,
    })

    renderFeedShell()

    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()

    const likeButton = screen.getByRole("button", { name: /^like$/i })
    expect(likeButton.getAttribute("aria-pressed")).toBe("false")
    expect(likeButton.textContent).toContain("10")

    await user.click(likeButton)

    // Immediately updated to optimistic state
    expect(likeButton.getAttribute("aria-pressed")).toBe("true")
    expect(likeButton.textContent).toContain("11")
    expect(mockedTogglePostLike).toHaveBeenCalledWith("post-batch-1")
  })

  it("rolls back optimistic like state and count if the API request fails", async () => {
    const user = userEvent.setup()
    mockedFetchPosts.mockResolvedValueOnce({
      items: [mockPost1],
      posts: [mockPost1],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    })
    mockedTogglePostLike.mockRejectedValueOnce(new Error("Network Error"))

    renderFeedShell()

    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()

    const likeButton = screen.getByRole("button", { name: /^like$/i })
    expect(likeButton.getAttribute("aria-pressed")).toBe("false")
    expect(likeButton.textContent).toContain("10")

    // Click like
    await user.click(likeButton)

    // Wait for the failure to roll back to unliked (10 likes)
    await waitFor(() => {
      expect(likeButton.getAttribute("aria-pressed")).toBe("false")
      expect(likeButton.textContent).toContain("10")
    })

    expect(toast.error).toHaveBeenCalled()
  })

  it("rolls back and opens auth modal if like request fails with 401 Unauthorized", async () => {
    const user = userEvent.setup()
    mockedFetchPosts.mockResolvedValueOnce({
      items: [mockPost1],
      posts: [mockPost1],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    })
    mockedTogglePostLike.mockRejectedValueOnce(
      new ApiRequestError("Unauthorized", "UNAUTHORIZED", 401),
    )

    renderFeedShell()

    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()

    const likeButton = screen.getByRole("button", { name: /^like$/i })
    await user.click(likeButton)

    // Rolls back optimistic like
    await waitFor(() => {
      expect(likeButton.getAttribute("aria-pressed")).toBe("false")
      expect(likeButton.textContent).toContain("10")
    })

    expect(mockedOpenAuthDialog).toHaveBeenCalledWith("login")
  })

  it("renders community posts with media and author information", async () => {
    mockedFetchPosts.mockResolvedValueOnce({
      items: [mockPost1, mockPost2],
      posts: [mockPost1, mockPost2],
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
    })

    renderFeedShell()

    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()
    expect(
      screen.getAllByText("Sunny morning walk along Sisowath Quay").length,
    ).toBeGreaterThan(0)
    expect(screen.getAllByText("Dara").length).toBeGreaterThan(0)
    const firstImages = screen.getAllByRole("img", {
      name: /Batch 1: Riverside Morning/i,
    })
    expect(firstImages[0]?.getAttribute("src")).toBe(
      "https://example.com/riverside.webp",
    )

    expect(screen.getByText("Batch 2: Evening Hotpot")).toBeTruthy()
    expect(
      screen.getAllByText("Dinner with friends at Toul Kork").length,
    ).toBeGreaterThan(0)
    expect(screen.getAllByText("Sophea").length).toBeGreaterThan(0)
    const secondImages = screen.getAllByRole("img", {
      name: /Batch 2: Evening Hotpot/i,
    })
    expect(secondImages[0]?.getAttribute("src")).toBe(
      "https://example.com/hotpot.webp",
    )
  })

  it("shares a post through the native share dialog when available", async () => {
    const user = userEvent.setup()
    const shareMock = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(globalThis, "navigator", {
      value: { ...originalNavigator, share: shareMock },
      configurable: true,
      writable: true,
    })

    mockedFetchPosts.mockResolvedValueOnce({
      items: [mockPost1],
      posts: [mockPost1],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    })

    renderFeedShell()
    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()

    const shareButtons = screen.getAllByRole("button", { name: /^share$/i })
    await user.click(shareButtons[0]!)

    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Batch 1: Riverside Morning",
        text: "Sunny morning walk along Sisowath Quay",
        url: expect.stringContaining("/feed#post-batch-1"),
      }),
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("copies a post link to the clipboard and shows a confirmation toast", async () => {
    const user = userEvent.setup()
    const writeTextMock = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(globalThis, "navigator", {
      value: {
        ...originalNavigator,
        share: undefined,
        clipboard: { writeText: writeTextMock },
      },
      configurable: true,
      writable: true,
    })

    mockedFetchPosts.mockResolvedValueOnce({
      items: [mockPost1, mockPost2],
      posts: [mockPost1, mockPost2],
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
    })

    renderFeedShell()
    expect(await screen.findByText("Batch 1: Riverside Morning")).toBeTruthy()

    const shareButtons = screen.getAllByRole("button", { name: /^share$/i })
    await user.click(shareButtons[1]!)

    expect(writeTextMock).toHaveBeenCalledWith(
      expect.stringContaining("/feed#post-batch-2"),
    )
    expect(toast.success).toHaveBeenCalledWith("Post link copied to clipboard")
  })
})
