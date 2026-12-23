import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { FeedCard } from "@/components/cards/feed-card"
import type { FeedPost } from "@/data"
import { CommentDraftHandover, resetCommentDrafts } from "@/features/feed"
import { LanguageProvider } from "@/i18n"
import { appEn } from "@/i18n/app-en"
import { ApiRequestError } from "@/lib/api"
import { openAuthDialog } from "@/lib/auth-dialog"
import { createComment, fetchComments } from "@/lib/comments-api"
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
const mockedFetchComments = vi.mocked(fetchComments)
const mockedCreateComment = vi.mocked(createComment)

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
  clear: vi.fn(),
}

function renderCard() {
  return render(
    <LanguageProvider>
      <FeedCard post={post} />
    </LanguageProvider>,
  )
}

beforeEach(() => resetCommentDrafts())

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

const existingComment = {
  id: "c1",
  postId: "p1",
  text: "First comment text",
  author: { id: "u2", name: "Sok", avatar: null },
  createdAt: "2026-01-01T00:00:00.000Z",
}

async function openCommentsDialog() {
  const user = userEvent.setup()
  renderCard()
  const commentsButton = screen.getByRole("button", { name: appEn.card.comments })
  await user.click(commentsButton)
  return { user, commentsButton }
}

async function submitText(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByLabelText(appEn.feed.commentPlaceholder), text)
  await user.click(screen.getByRole("button", { name: appEn.feed.submitComment }))
}

describe("FeedCard comments characterization (T16)", () => {
  beforeAll(() => {
    // jsdom does not implement scrollIntoView, used by the comments dialog.
    Element.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()
    mockedPermissions.mockReturnValue(signedInPermissions)
    mockedFetchComments.mockResolvedValue([existingComment])
  })

  it("fetches comments on open and shows them with their count", async () => {
    const { commentsButton } = await openCommentsDialog()

    expect(await screen.findByText("First comment text")).toBeTruthy()
    expect(mockedFetchComments).toHaveBeenCalledWith("p1")
    expect(commentsButton.textContent).toBe("1")
  })

  it("appends a successful comment and increments the count without a toast", async () => {
    mockedCreateComment.mockResolvedValue({
      ...existingComment,
      id: "c2",
      text: "Nice!",
    })
    const { user, commentsButton } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    expect(await screen.findByText("Nice!")).toBeTruthy()
    expect(mockedCreateComment).toHaveBeenCalledWith("p1", "Nice!")
    expect(commentsButton.textContent).toBe("2")
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("opens the login dialog for a signed-out comment without calling the API", async () => {
    mockedPermissions.mockReturnValue(null)
    const { user } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    expect(mockedOpenAuth).toHaveBeenCalledWith("login")
    expect(mockedCreateComment).not.toHaveBeenCalled()
  })

  it("leaves the list and count unchanged and shows an error when a comment fails", async () => {
    mockedCreateComment.mockRejectedValue(new Error("Network Error"))
    const { user, commentsButton } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(appEn.feed.commentFailed),
    )
    expect(toast.error).not.toHaveBeenCalledWith(appEn.feed.likeFailed)
    expect(screen.queryByText("Nice!")).toBeNull()
    expect(screen.getByText("First comment text")).toBeTruthy()
    expect(commentsButton.textContent).toBe("1")
    expect(mockedOpenAuth).not.toHaveBeenCalled()
  })

  it("opens the login dialog when a comment fails with 401", async () => {
    mockedCreateComment.mockRejectedValue(
      new ApiRequestError("Unauthorized", "UNAUTHORIZED", 401),
    )
    const { user } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    await waitFor(() => expect(mockedOpenAuth).toHaveBeenCalledWith("login"))
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("shows an error and keeps the fallback list and count when loading fails", async () => {
    mockedFetchComments.mockRejectedValue(new Error("Network Error"))
    const { commentsButton } = await openCommentsDialog()

    await waitFor(() => expect(mockedFetchComments).toHaveBeenCalledWith("p1"))
    expect(await screen.findByText(appEn.feed.noComments)).toBeTruthy()
    expect(commentsButton.textContent).toBe("5")
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(appEn.feed.commentsLoadFailed),
    )
  })

  it("keeps the typed text when the comment fails", async () => {
    mockedCreateComment.mockRejectedValue(new Error("Network Error"))
    const { user } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(
      screen.getByLabelText<HTMLInputElement>(appEn.feed.commentPlaceholder).value,
    ).toBe("Nice!")
  })
})

describe("FeedCard comment draft (T19)", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()
    mockedPermissions.mockReturnValue(signedInPermissions)
    mockedFetchComments.mockResolvedValue([existingComment])
  })

  const draft = () =>
    screen.getByLabelText<HTMLInputElement>(appEn.feed.commentPlaceholder).value

  it("clears the input after a successful comment", async () => {
    mockedCreateComment.mockResolvedValue({ ...existingComment, id: "c2", text: "Nice!" })
    const { user } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    expect(await screen.findByText("Nice!")).toBeTruthy()
    expect(draft()).toBe("")
  })

  it("keeps the input on a signed-out submit", async () => {
    mockedPermissions.mockReturnValue(null)
    const { user } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    expect(draft()).toBe("Nice!")
  })

  it("keeps the input when a comment fails with 401", async () => {
    mockedCreateComment.mockRejectedValue(
      new ApiRequestError("Unauthorized", "UNAUTHORIZED", 401),
    )
    const { user } = await openCommentsDialog()
    await screen.findByText("First comment text")

    await submitText(user, "Nice!")

    await waitFor(() => expect(mockedOpenAuth).toHaveBeenCalledWith("login"))
    expect(draft()).toBe("Nice!")
  })
})

describe("FeedCard comment draft ownership (T19)", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()
    mockedFetchComments.mockResolvedValue([existingComment])
  })

  const sessionOf = (id: string | null): PermissionsValue | null =>
    id ? { ...signedInPermissions, user: { ...signedInPermissions.user!, id } } : null

  async function typeThenSwitch(first: string | null, ...next: (string | null)[]) {
    mockedPermissions.mockReturnValue(sessionOf(first))
    const tree = () => (
      <LanguageProvider>
        <CommentDraftHandover />
        <FeedCard post={post} />
      </LanguageProvider>
    )
    const { rerender } = render(tree())
    const user = userEvent.setup()
    const open = () => user.click(screen.getByRole("button", { name: appEn.card.comments }))
    const input = () =>
      screen.getByLabelText<HTMLInputElement>(appEn.feed.commentPlaceholder)

    await open()
    await user.type(input(), "My words")
    await user.click(screen.getByRole("button", { name: appEn.feed.closeModal }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    for (const id of next) {
      mockedPermissions.mockReturnValue(sessionOf(id))
      rerender(tree())
    }
    await open()
    return input().value
  }

  it("never shows one user's draft to another", async () => {
    expect(await typeThenSwitch("u1", null, "u2")).toBe("")
  })

  it("keeps text typed while signed out after signing in", async () => {
    expect(await typeThenSwitch(null, "u1")).toBe("My words")
  })

  it("restores a user's draft after the session ends and they sign in again", async () => {
    expect(await typeThenSwitch("u1", null, "u1")).toBe("My words")
  })
})
