import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { FeedCard } from "@/components/cards/feed-card"
import type { FeedPost } from "@/data"
import { LanguageProvider } from "@/i18n"
import { ApiRequestError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { useOptionalPermissions, type PermissionsValue } from "@/lib/permissions"
import { togglePostLike } from "@/lib/posts-api"
import { toast } from "sonner"

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }))
vi.mock("@/lib/auth-dialog", () => ({ openAuthDialog: vi.fn() }))
vi.mock("@/lib/permissions", () => ({ useOptionalPermissions: vi.fn() }))
vi.mock("@/lib/comments-api", () => ({
  createComment: vi.fn(),
  fetchComments: vi.fn(),
}))
vi.mock("@/lib/posts-api", () => ({
  togglePostLike: vi.fn(),
}))
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const mockedPermissions = vi.mocked(useOptionalPermissions)
const mockedOpenAuth = vi.mocked(openAuthDialog)
const mockedToggle = vi.mocked(togglePostLike)

const post: FeedPost = {
  id: "p1",
  title: "Thrift Tour",
  description: "Exploring Russian Market",
  image: "/photo.jpg",
  location: "Russian Market (TTP)",
  timestamp: "2h ago",
  author: { name: "Dara", handle: "@dara", avatar: "a.jpg", verified: true },
  stats: { likes: 10, views: 100, comments: 5 },
}

const signedInPermissions: PermissionsValue = {
  user: {
    id: "u1",
    name: "Dara",
    email: "dara@example.com",
    role: "user",
    permissions: [],
  },
  permissions: [],
  isLoading: false,
  has: () => false,
  refresh: async () => {},
}

function renderCard() {
  return render(
    <LanguageProvider>
      <FeedCard post={post} />
    </LanguageProvider>,
  )
}

describe("FeedCard fallback characterization (T3 Task 0, D14)", () => {
  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()
  })

  it("opens the login dialog for a signed-out like without calling the API", async () => {
    mockedPermissions.mockReturnValue(null)
    const user = userEvent.setup()
    renderCard()

    await user.click(screen.getByRole("button", { name: /like/i }))

    expect(mockedOpenAuth).toHaveBeenCalledWith("login")
    expect(mockedToggle).not.toHaveBeenCalled()
  })

  it("calls togglePostLike for a signed-in like", async () => {
    mockedPermissions.mockReturnValue(signedInPermissions)
    mockedToggle.mockResolvedValue({ id: "p1", liked: true, likesCount: 11 })
    const user = userEvent.setup()
    renderCard()

    await user.click(screen.getByRole("button", { name: /like/i }))

    await waitFor(() => expect(mockedToggle).toHaveBeenCalledWith("p1"))
  })

  it("updates the like optimistically before the API resolves", async () => {
    mockedPermissions.mockReturnValue(signedInPermissions)
    mockedToggle.mockReturnValue(new Promise<never>(() => {}))
    const user = userEvent.setup()
    renderCard()

    const likeButton = screen.getByRole("button", { name: /like/i })
    expect(likeButton.getAttribute("aria-pressed")).toBe("false")
    expect(likeButton.textContent).toContain("10")

    await user.click(likeButton)

    // Optimistic update: the API promise is still pending.
    expect(likeButton.getAttribute("aria-pressed")).toBe("true")
    expect(likeButton.textContent).toContain("11")
    expect(mockedToggle).toHaveBeenCalledWith("p1")
  })

  it("uses the server's like count when it differs from the optimistic value", async () => {
    mockedPermissions.mockReturnValue(signedInPermissions)
    // Derived optimistic count is 11 (base 10 + 1); the server reports 42.
    mockedToggle.mockResolvedValue({ id: "p1", liked: true, likesCount: 42 })
    const user = userEvent.setup()
    renderCard()

    await user.click(screen.getByRole("button", { name: /like/i }))

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /unlike/i }).textContent).toContain(
        "42",
      ),
    )
  })

  it("shows an error and reverts an optimistic like when the request fails", async () => {
    mockedPermissions.mockReturnValue(signedInPermissions)
    mockedToggle.mockRejectedValue(new Error("server error"))
    const user = userEvent.setup()
    renderCard()

    const likeButton = screen.getByRole("button", { name: /like/i })
    await user.click(likeButton)

    await waitFor(() => expect(likeButton.getAttribute("aria-pressed")).toBe("false"))
    expect(likeButton.textContent).toContain("10")
    expect(toast.error).toHaveBeenCalledWith(
      "Could not update like status. Please try again.",
    )
  })

  it("rolls back and opens the login dialog when a like fails with 401", async () => {
    mockedPermissions.mockReturnValue(signedInPermissions)
    mockedToggle.mockRejectedValue(
      new ApiRequestError("Unauthorized", "UNAUTHORIZED", 401),
    )
    const user = userEvent.setup()
    renderCard()

    const likeButton = screen.getByRole("button", { name: /like/i })
    await user.click(likeButton)

    await waitFor(() => expect(likeButton.getAttribute("aria-pressed")).toBe("false"))
    expect(mockedOpenAuth).toHaveBeenCalledWith("login")
    expect(toast.error).not.toHaveBeenCalled()
  })

  // T6 C0d, flipped in Task 2: the fallback reconciles with post.liked.
  it("reflects a post.liked change while mounted", () => {
    mockedPermissions.mockReturnValue(signedInPermissions)
    const { rerender } = render(
      <LanguageProvider>
        <FeedCard post={post} />
      </LanguageProvider>,
    )

    const likeButton = screen.getByRole("button", { name: /like/i })
    expect(likeButton.getAttribute("aria-pressed")).toBe("false")

    rerender(
      <LanguageProvider>
        <FeedCard post={{ ...post, liked: true }} />
      </LanguageProvider>,
    )

    expect(likeButton.getAttribute("aria-pressed")).toBe("true")
  })
})
