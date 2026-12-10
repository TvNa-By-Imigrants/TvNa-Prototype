import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { Post } from "@repo/contracts"

import { FeedShell } from "@/components/page/feed/feed-shell"
import { LanguageProvider } from "@/i18n"
import { PermissionsProvider, usePermissions } from "@/lib/permissions"
import { fetchFollowingPosts, fetchPosts, togglePostLike } from "@/lib/posts-api"
import { fetchNotifications } from "@/lib/notifications-api"

const meState = vi.hoisted(() => ({
  me: null as { id: string; name: string } | null,
}))

vi.mock("@/lib/api", () => ({
  apiRequest: vi.fn(() => Promise.resolve({ user: meState.me })),
  AUTH_UNAUTHORIZED_EVENT: "auth:unauthorized",
}))

vi.mock("@/lib/auth-dialog", () => ({
  openAuthDialog: vi.fn(),
}))

vi.mock("@/lib/posts-api", () => ({
  fetchPosts: vi.fn(),
  fetchFollowingPosts: vi.fn(),
  togglePostLike: vi.fn(),
}))

vi.mock("@/lib/notifications-api", () => ({
  fetchNotifications: vi.fn(),
}))

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/feed" }),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

const mockedFetchPosts = vi.mocked(fetchPosts)
const mockedFetchFollowingPosts = vi.mocked(fetchFollowingPosts)
const mockedFetchNotifications = vi.mocked(fetchNotifications)
const mockedTogglePostLike = vi.mocked(togglePostLike)

function page(items: Post[] = []) {
  return {
    items,
    posts: items,
    total: items.length,
    page: 1,
    limit: 10,
    totalPages: 1,
  }
}

function followingPost(title: string, id: string): Post {
  return {
    id,
    userId: "author-1",
    title,
    description: `${title} description`,
    image: "",
    photos: [],
    tags: [],
    stats: { likes: 0, comments: 0, views: 0, shares: 0 },
    author: {
      id: "author-1",
      name: "Author One",
      handle: "@author1",
      avatar: null,
      verified: false,
    },
    liked: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  }
}

function communityPost(id: string, title: string, liked = false): Post {
  return {
    id,
    userId: "author-1",
    title,
    description: `${title} description`,
    image: "",
    photos: [],
    tags: [],
    stats: { likes: liked ? 1 : 0, comments: 0, views: 0, shares: 0 },
    author: {
      id: "author-1",
      name: "Author One",
      handle: "@author1",
      avatar: null,
      verified: false,
    },
    liked,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  }
}

function notification(name: string, id: string) {
  return {
    id,
    kind: "like" as const,
    actor: { id, name, handle: `@${name.replace(" ", "")}`, avatar: null },
    postId: "p1",
    excerpt: null,
    read: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  }
}

function RefreshButton() {
  const { refresh } = usePermissions()
  return <button onClick={() => void refresh()}>refresh</button>
}

function renderFeed() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <PermissionsProvider>
        <LanguageProvider>
          <FeedShell />
          <RefreshButton />
        </LanguageProvider>
      </PermissionsProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.setItem("tvna-language", "en")
  vi.clearAllMocks()
  meState.me = null
  mockedFetchPosts.mockResolvedValue(page())
  mockedFetchFollowingPosts.mockResolvedValue(page())
  mockedFetchNotifications.mockResolvedValue([])
  mockedTogglePostLike.mockReset()
})

describe("feed personal data across account switch", () => {
  it("does not render the previous user's personal data after switching accounts", async () => {
    const user = userEvent.setup()

    meState.me = { id: "user-1", name: "User One" }
    mockedFetchNotifications.mockResolvedValue([notification("User One", "n-1")])

    renderFeed()
    expect(await screen.findByText("User One liked your post.")).toBeTruthy()

    // Switch to a different signed-in user while the FeedShell stays mounted.
    meState.me = { id: "user-2", name: "User Two" }
    mockedFetchNotifications.mockResolvedValue([notification("User Two", "n-2")])

    await user.click(screen.getByRole("button", { name: "refresh" }))

    expect(await screen.findByText("User Two liked your post.")).toBeTruthy()
    expect(screen.queryByText("User One liked your post.")).toBeNull()
  })
})

describe("feed following posts across account switch", () => {
  it("switches following-post content between accounts while FeedShell stays mounted", async () => {
    const user = userEvent.setup()

    meState.me = { id: "user-1", name: "User One" }
    mockedFetchFollowingPosts.mockResolvedValue(
      page([followingPost("User One Following Post", "fp-1")]),
    )

    renderFeed()
    expect(await screen.findByText("Shared: User One Following Post")).toBeTruthy()

    // Switch to a different signed-in user while FeedShell stays mounted.
    meState.me = { id: "user-2", name: "User Two" }
    mockedFetchFollowingPosts.mockResolvedValue(
      page([followingPost("User Two Following Post", "fp-2")]),
    )

    await user.click(screen.getByRole("button", { name: "refresh" }))

    expect(await screen.findByText("Shared: User Two Following Post")).toBeTruthy()
    expect(screen.queryByText("Shared: User One Following Post")).toBeNull()
  })
})

// T6 like-state cases (plan ids C0a/C0b/C0c/C0f), flipped in Task 1 to assert
// viewer-scoped behavior instead of the original D7 defect.
describe("feed like state across account switch", () => {
  it("does not show A's liked state to B after a same-mounted switch", async () => {
    const user = userEvent.setup()
    meState.me = { id: "user-a", name: "User A" }
    mockedFetchPosts.mockResolvedValue(page([communityPost("post-x", "Post X", false)]))
    mockedTogglePostLike.mockResolvedValue({ id: "post-x", liked: true, likesCount: 1 })
    const { container } = renderFeed()
    const tabsNode = container.querySelector('[data-slot="tabs"]')

    const likeButton = await screen.findByRole("button", { name: /^like$/i })
    await user.click(likeButton)
    await waitFor(() => expect(likeButton.getAttribute("aria-pressed")).toBe("true"))

    // Switch to B while FeedShell stays mounted; B's server copy is unliked.
    meState.me = { id: "user-b", name: "User B" }
    await user.click(screen.getByRole("button", { name: "refresh" }))
    await screen.findByText("Post X")

    // Same mounted FeedShell (no remount): B sees X unpressed.
    expect(
      screen.getByRole("button", { name: /^like$/i }).getAttribute("aria-pressed"),
    ).toBe("false")
    expect(container.querySelector('[data-slot="tabs"]')).toBe(tabsNode)
  })

  it("does not show A's liked state to a guest after session expiry", async () => {
    const user = userEvent.setup()
    meState.me = { id: "user-a", name: "User A" }
    mockedFetchPosts.mockResolvedValue(page([communityPost("post-x", "Post X", false)]))
    mockedTogglePostLike.mockResolvedValue({ id: "post-x", liked: true, likesCount: 1 })
    renderFeed()

    const likeButton = await screen.findByRole("button", { name: /^like$/i })
    await user.click(likeButton)
    await waitFor(() => expect(likeButton.getAttribute("aria-pressed")).toBe("true"))

    // Session expires in place: the viewer becomes a guest without a remount.
    act(() => {
      window.dispatchEvent(new Event("auth:unauthorized"))
    })
    await screen.findByText("Post X")

    // The guest sees X unpressed: A's override is scoped to A.
    expect(
      screen.getByRole("button", { name: /^like$/i }).getAttribute("aria-pressed"),
    ).toBe("false")
  })

  it("does not show A's in-flight like result to B after the switch", async () => {
    const user = userEvent.setup()
    meState.me = { id: "user-a", name: "User A" }
    mockedFetchPosts.mockResolvedValue(page([communityPost("post-x", "Post X", false)]))

    let resolveLike!: (value: { id: string; liked: boolean; likesCount: number }) => void
    mockedTogglePostLike.mockImplementation(
      () => new Promise((resolve) => { resolveLike = resolve }),
    )

    renderFeed()
    const likeButton = await screen.findByRole("button", { name: /^like$/i })
    await user.click(likeButton)
    await waitFor(() => expect(likeButton.getAttribute("aria-pressed")).toBe("true"))

    // Switch to B while A's like is still in flight.
    meState.me = { id: "user-b", name: "User B" }
    await user.click(screen.getByRole("button", { name: "refresh" }))
    await screen.findByText("Post X")

    await act(async () => {
      resolveLike({ id: "post-x", liked: true, likesCount: 1 })
    })

    // A's stale result is discarded; B still sees X unpressed.
    expect(
      screen.getByRole("button", { name: /^like$/i }).getAttribute("aria-pressed"),
    ).toBe("false")
  })

  it("keeps B's own liked post pressed", async () => {
    meState.me = { id: "user-b", name: "User B" }
    mockedFetchPosts.mockResolvedValue(page([communityPost("post-y", "Post Y", true)]))
    renderFeed()

    await screen.findByText("Post Y")
    expect(
      screen.getByRole("button", { name: /^unlike$/i }).getAttribute("aria-pressed"),
    ).toBe("true")
  })
})
