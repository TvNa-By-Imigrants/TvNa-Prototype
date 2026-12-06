import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { Post } from "@repo/contracts"

import { FeedShell } from "@/components/page/feed/feed-shell"
import { LanguageProvider } from "@/i18n"
import { PermissionsProvider, usePermissions } from "@/lib/permissions"
import { fetchFollowingPosts, fetchPosts } from "@/lib/posts-api"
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
