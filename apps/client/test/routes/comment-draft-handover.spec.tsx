import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Post, SessionUser } from "@repo/contracts"

import { resetCommentDrafts } from "@/features/feed"
import { appEn } from "@/i18n/app-en"
import { fetchComments } from "@/lib/comments-api"
import { fetchPosts } from "@/lib/posts-api"
import { routeTree } from "@/routeTree.gen"

const session = vi.hoisted(() => ({ me: null as SessionUser | null }))

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  apiRequest: vi.fn(async () => ({ user: session.me })),
}))
vi.mock("@/lib/comments-api", () => ({ createComment: vi.fn(), fetchComments: vi.fn() }))
vi.mock("@/lib/places-api", () => ({
  fetchPlaces: vi.fn(async () => ({ items: [], total: 0, page: 1, limit: 4, totalPages: 1 })),
}))
vi.mock("@/lib/posts-api", () => ({
  fetchPosts: vi.fn(),
  togglePostLike: vi.fn(),
  fetchFollowingPosts: vi.fn(),
}))

const post: Post = {
  id: "post-1",
  userId: "author",
  title: "Post 1",
  description: "Body",
  image: "/photo.jpg",
  photos: [],
  location: null,
  locationUrl: null,
  tags: [],
  stats: { likes: 0, comments: 0, views: 0, shares: 0 },
  author: { id: "author", name: "Author", handle: "author", avatar: null, verified: false },
  liked: false,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}

const member = (id: string): SessionUser => ({
  id,
  name: id,
  email: `${id}@example.com`,
  role: "user",
  permissions: [],
})

describe("signed-out comment drafts at sign-in (T19)", () => {
  beforeEach(() => {
    resetCommentDrafts()
    localStorage.setItem("tvna-language", "en")
    Element.prototype.scrollIntoView = vi.fn()
    window.scrollTo = vi.fn()
    session.me = null
    vi.mocked(fetchComments).mockResolvedValue([])
    vi.mocked(fetchPosts).mockResolvedValue({
      items: [post],
      posts: [post],
      total: 1,
      page: 1,
      limit: 4,
      totalPages: 1,
    })
  })

  it("go to the first user who signs in, even on a page without comments", async () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    const input = () => screen.getByLabelText<HTMLInputElement>(appEn.feed.commentPlaceholder)
    const openCard = async () => {
      await screen.findByText("Post 1")
      await user.click(screen.getByRole("button", { name: appEn.card.comments }))
    }
    const closeDialog = async () => {
      await user.click(screen.getByRole("button", { name: appEn.feed.closeModal }))
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    }
    // The session is re-read on every path change.
    const visit = async (to: "/" | "/place", me: SessionUser | null) => {
      session.me = me
      await act(() => router.navigate({ to }))
      await act(async () => {})
    }

    await openCard()
    await user.type(input(), "Guest words")
    await closeDialog()

    // user-a signs in and out again without ever seeing a comment dialog.
    await visit("/place", member("user-a"))
    expect(screen.queryByText("Post 1")).toBeNull()
    await visit("/", null)
    await visit("/place", null)

    await visit("/", member("user-b"))
    await openCard()
    expect(input().value).toBe("")
    await closeDialog()

    await visit("/place", member("user-a"))
    await visit("/", member("user-a"))
    await openCard()
    expect(input().value).toBe("Guest words")
  })
})
