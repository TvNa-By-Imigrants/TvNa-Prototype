import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"

import {
  FeedPostCard,
  PostCommentsDialog,
} from "@/components/page/feed/posts"
import type { FeedComment } from "@/components/organisms/post-comments"
import type { FeedPost } from "@/data"
import { resetCommentDrafts } from "@/features/feed"
import { LanguageProvider } from "@/i18n"

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const mockPost: FeedPost = {
  id: "feed-test-1",
  title: "Bayon Temple Morning",
  description: "Sunrise at Angkor Thom is magical",
  image: "https://example.com/bayon.jpg",
  location: "Angkor Thom, Siem Reap",
  timestamp: "1h ago",
  tags: ["#Visit"],
  author: {
    name: "Tovna24 Editorial",
    handle: "@tovna24",
    avatar: "https://example.com/editorial.jpg",
    verified: true,
  },
  stats: {
    likes: 128,
    comments: 24,
    views: 1400,
  },
}

const mockComments: FeedComment[] = [
  {
    id: "c-1",
    author: "Sokha Vanna",
    avatar: "https://example.com/sokha.jpg",
    timestamp: "42m",
    text: "Beautiful scenery!",
    textKm: "ទេសភាពស្អាតណាស់!",
  },
]

beforeEach(() => resetCommentDrafts())

describe("FeedPostCard & PostCommentsDialog", () => {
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

  it("renders author line, description, 4:3 media, and place info", () => {
    render(
      <LanguageProvider>
        <FeedPostCard
          post={mockPost}
          commentCount={24}
          liked={false}
          onOpenComments={vi.fn()}
        />
      </LanguageProvider>,
    )

    expect(screen.getByText("Tovna24 Editorial")).toBeTruthy()
    expect(screen.getByText("Sunrise at Angkor Thom is magical")).toBeTruthy()
    expect(screen.getByText("Bayon Temple Morning")).toBeTruthy()
    expect(screen.getAllByText("Angkor Thom, Siem Reap").length).toBeGreaterThan(0)
    const locationLinks = screen.getAllByRole("link", { name: /Angkor Thom, Siem Reap/i })
    expect(locationLinks.length).toBeGreaterThan(0)
    expect(locationLinks[0]?.getAttribute("href")).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=Angkor%20Thom%2C%20Siem%20Reap",
    )
    expect(locationLinks[0]?.getAttribute("target")).toBe("_blank")
    expect(locationLinks[0]?.getAttribute("rel")).toBe("noopener noreferrer")
    expect(screen.getByText("#Visit")).toBeTruthy()

    const img = screen.getByRole("img", { name: /Bayon Temple Morning/i })
    expect(img.getAttribute("src")).toBe("https://example.com/bayon.jpg")
  })

  it("uses post.locationUrl when provided instead of default Google directions query", () => {
    const postWithCustomUrl: FeedPost = {
      ...mockPost,
      location: "Riverside Sisowath",
      locationUrl: "https://maps.app.goo.gl/riverside123",
    }

    render(
      <LanguageProvider>
        <FeedPostCard
          post={postWithCustomUrl}
          commentCount={10}
          liked={false}
          onOpenComments={vi.fn()}
        />
      </LanguageProvider>,
    )

    const locationLinks = screen.getAllByRole("link", { name: /Riverside Sisowath/i })
    expect(locationLinks.length).toBeGreaterThan(0)
    expect(locationLinks[0]?.getAttribute("href")).toBe("https://maps.app.goo.gl/riverside123")
    expect(screen.queryByText("https://maps.app.goo.gl/riverside123")).toBeNull()
  })

  it("renders controlled liked state and calls onLikeToggle with the next value", async () => {
    const user = userEvent.setup()
    const onLikeToggle = vi.fn()

    const { rerender } = render(
      <LanguageProvider>
        <FeedPostCard
          post={mockPost}
          commentCount={24}
          liked={false}
          onLikeToggle={onLikeToggle}
          onOpenComments={vi.fn()}
        />
      </LanguageProvider>,
    )

    const likeBtn = screen.getByRole("button", { name: /^like$/i })
    expect(likeBtn.getAttribute("aria-pressed")).toBe("false")
    expect(likeBtn.textContent).toContain("128")

    await user.click(likeBtn)

    expect(onLikeToggle).toHaveBeenCalledWith("feed-test-1", true)

    rerender(
      <LanguageProvider>
        <FeedPostCard
          post={mockPost}
          commentCount={24}
          liked={true}
          onLikeToggle={onLikeToggle}
          onOpenComments={vi.fn()}
        />
      </LanguageProvider>,
    )

    expect(likeBtn.getAttribute("aria-pressed")).toBe("true")
    expect(likeBtn.textContent).toContain("129")
  })

  it("triggers onOpenComments when clicking the comment button", async () => {
    const user = userEvent.setup()
    const onOpenComments = vi.fn()

    render(
      <LanguageProvider>
        <FeedPostCard
          post={mockPost}
          commentCount={24}
          liked={false}
          onOpenComments={onOpenComments}
        />
      </LanguageProvider>,
    )

    const commentBtn = screen.getByRole("button", { name: /comments 24/i })
    await user.click(commentBtn)

    expect(onOpenComments).toHaveBeenCalledWith(mockPost)
  })

  it("copies post link and displays toast on share", async () => {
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
        <FeedPostCard
          post={mockPost}
          commentCount={24}
          liked={false}
          onOpenComments={vi.fn()}
        />
      </LanguageProvider>,
    )

    const shareBtn = screen.getByRole("button", { name: /share/i })
    await user.click(shareBtn)

    expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining("/feed#feed-test-1"))
    expect(toast.success).toHaveBeenCalledWith("Post link copied to clipboard")
  })

  it("renders comments dialog and handles submitting a comment", async () => {
    const user = userEvent.setup()
    const onSubmitComment = vi.fn().mockResolvedValue(true)

    render(
      <LanguageProvider>
        <PostCommentsDialog
          post={mockPost}
          ownerId={null}
          comments={mockComments}
          commentCount={1}
          open={true}
          onOpenChange={vi.fn()}
          onSubmitComment={onSubmitComment}
        />
      </LanguageProvider>,
    )

    expect(screen.getByText("Beautiful scenery!")).toBeTruthy()
    expect(screen.getByText("Sokha Vanna")).toBeTruthy()

    const input = screen.getByPlaceholderText(/write a comment/i)
    await user.type(input, "Looks amazing!")

    const submitBtn = screen.getByRole("button", { name: /^post$/i })
    await user.click(submitBtn)

    expect(onSubmitComment).toHaveBeenCalledWith(mockPost, "Looks amazing!")
  })

  it("keeps the text and re-enables Send when the submit callback rejects", async () => {
    const user = userEvent.setup()
    const onSubmitComment = vi.fn().mockRejectedValue(new Error("boom"))

    render(
      <LanguageProvider>
        <PostCommentsDialog
          post={mockPost}
          ownerId="u1"
          comments={mockComments}
          commentCount={1}
          open={true}
          onOpenChange={vi.fn()}
          onSubmitComment={onSubmitComment}
        />
      </LanguageProvider>,
    )

    const input = screen.getByPlaceholderText<HTMLInputElement>(/write a comment/i)
    await user.type(input, "Looks amazing!")
    const submitBtn = screen.getByRole<HTMLButtonElement>("button", { name: /^post$/i })
    await user.click(submitBtn)

    await waitFor(() => expect(submitBtn.disabled).toBe(false))
    expect(input.value).toBe("Looks amazing!")
  })
})

describe("FeedPostCard count formatting characterization (T14)", () => {
  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()
  })

  it("abbreviates counts of 1000 and above with a k suffix", () => {
    render(
      <LanguageProvider>
        <FeedPostCard
          post={{ ...mockPost, stats: { ...mockPost.stats, likes: 1500, comments: 1000 } }}
          commentCount={1000}
          liked={false}
          onOpenComments={vi.fn()}
        />
      </LanguageProvider>,
    )

    expect(screen.getByText("1.5k")).toBeTruthy()
    expect(screen.getByText("1k")).toBeTruthy()
  })
})
