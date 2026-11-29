import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"

import { CommunityFeed } from "@/components/page/feed/community-feed"
import type { FeedPost } from "@/data"
import { LanguageProvider } from "@/i18n"

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

const customPosts: FeedPost[] = [
  {
    id: "post-1",
    title: "Community Clean-up",
    description: "Cleaning Chroy Changvar riverside together",
    image: "/clean.jpg",
    location: "Chroy Changvar",
    timestamp: "1h ago",
    author: {
      name: "Sophea",
      handle: "@sophea",
      avatar: "https://example.com/sophea.jpg",
      verified: true,
    },
    stats: {
      likes: 25,
      comments: 4,
      views: 340,
    },
  },
  {
    id: "post-2",
    title: "Best Coffee in BKK1",
    description: "Cold brews and matcha lattes on a sunny morning",
    image: "/coffee.jpg",
    location: "BKK1",
    timestamp: "3h ago",
    author: {
      name: "Vichea",
      handle: "@vichea",
      avatar: "https://example.com/vichea.jpg",
      verified: false,
    },
    stats: {
      likes: 42,
      comments: 12,
      views: 520,
    },
  },
]

describe("CommunityFeed", () => {
  const originalNavigator = { ...globalThis.navigator }

  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()
  })

  afterEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    })
  })

  it("renders a list of community posts with media and author information", () => {
    render(
      <LanguageProvider>
        <CommunityFeed posts={customPosts} />
      </LanguageProvider>,
    )

    // Verify first post
    expect(screen.getAllByText("Community Clean-up").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Cleaning Chroy Changvar riverside together").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Sophea").length).toBeGreaterThan(0)
    const firstImgs = screen.getAllByRole("img", { name: /Community Clean-up/i })
    expect(firstImgs[0]?.getAttribute("src")).toBe("/clean.jpg")

    // Verify second post
    expect(screen.getAllByText("Best Coffee in BKK1").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Cold brews and matcha lattes on a sunny morning").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Vichea").length).toBeGreaterThan(0)
    const secondImgs = screen.getAllByRole("img", { name: /Best Coffee in BKK1/i })
    expect(secondImgs[0]?.getAttribute("src")).toBe("/coffee.jpg")
  })

  it("clicking like toggles the state instantly with an optimistic UI update", async () => {
    const user = userEvent.setup()
    const onLikeToggle = vi.fn()

    render(
      <LanguageProvider>
        <CommunityFeed posts={customPosts} onLikeToggle={onLikeToggle} />
      </LanguageProvider>,
    )

    const likeButtons = screen.getAllByRole("button", { name: /^like$/i })
    expect(likeButtons.length).toBeGreaterThan(0)

    // First post like button (initial: 25 likes, aria-pressed: false)
    const firstLikeBtn = likeButtons[0]!
    expect(firstLikeBtn.getAttribute("aria-pressed")).toBe("false")
    expect(firstLikeBtn.textContent).toContain("25")

    // Click to like first post
    await user.click(firstLikeBtn)

    expect(firstLikeBtn.getAttribute("aria-pressed")).toBe("true")
    expect(firstLikeBtn.textContent).toContain("26")
    expect(onLikeToggle).toHaveBeenCalledWith("post-1", true)

    // Click to unlike first post
    await user.click(firstLikeBtn)

    expect(firstLikeBtn.getAttribute("aria-pressed")).toBe("false")
    expect(firstLikeBtn.textContent).toContain("25")
    expect(onLikeToggle).toHaveBeenCalledWith("post-1", false)
  })

  it("supports initialLikedPostIds prop", () => {
    render(
      <LanguageProvider>
        <CommunityFeed posts={customPosts} initialLikedPostIds={["post-2"]} />
      </LanguageProvider>,
    )

    // Post 1 is not liked
    const unlikedButtons = screen.getAllByRole("button", { name: /^like$/i })
    expect(unlikedButtons[0]?.getAttribute("aria-pressed")).toBe("false")

    // Post 2 is liked
    const likedButtons = screen.getAllByRole("button", { name: /^unlike$/i })
    expect(likedButtons[0]?.getAttribute("aria-pressed")).toBe("true")
    expect(likedButtons[0]?.textContent).toContain("43")
  })

  it("clicking share opens native share dialog when available", async () => {
    const user = userEvent.setup()
    const shareMock = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(globalThis, "navigator", {
      value: {
        ...originalNavigator,
        share: shareMock,
      },
      configurable: true,
      writable: true,
    })

    render(
      <LanguageProvider>
        <CommunityFeed posts={customPosts} />
      </LanguageProvider>,
    )

    const shareButtons = screen.getAllByRole("button", { name: /^share$/i })
    await user.click(shareButtons[0]!)

    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Community Clean-up",
        text: "Cleaning Chroy Changvar riverside together",
        url: expect.stringContaining("/feed#post-1"),
      }),
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("clicking share copies post link to clipboard and shows confirmation toast", async () => {
    const user = userEvent.setup()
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

    render(
      <LanguageProvider>
        <CommunityFeed posts={customPosts} />
      </LanguageProvider>,
    )

    const shareButtons = screen.getAllByRole("button", { name: /^share$/i })
    await user.click(shareButtons[1]!)

    expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining("/feed#post-2"))
    expect(toast.success).toHaveBeenCalledWith("Post link copied to clipboard")
  })
})
