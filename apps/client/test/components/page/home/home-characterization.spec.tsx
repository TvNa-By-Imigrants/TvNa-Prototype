import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { PaginatedPlaces, PaginatedPosts, Place, Post } from "@repo/contracts"

import { HomeView } from "@/components/page/home"
import { CommentDraftHandover, resetCommentDrafts } from "@/features/feed"
import { LanguageProvider } from "@/i18n"
import { appEn } from "@/i18n/app-en"
import { PermissionsProvider, usePermissions } from "@/lib/permissions"
import { PlanProvider } from "@/lib/plan-context"
import { apiRequest } from "@/lib/api"
import { createComment, fetchComments } from "@/lib/comments-api"
import { fetchPlaces } from "@/lib/places-api"
import { fetchPosts } from "@/lib/posts-api"

type MockSessionUser = {
  id: string
  name: string
  email: string
  role: string
  permissions: string[]
}

const sessionState = vi.hoisted(() => ({
  me: null as MockSessionUser | null,
  holdSession: false,
  releaseSession: null as ((user: MockSessionUser | null) => void) | null,
}))

vi.mock("@/lib/api", () => ({
  apiRequest: vi.fn(() => {
    if (sessionState.holdSession) {
      return new Promise<{ user: MockSessionUser | null }>((resolve) => {
        sessionState.releaseSession = (user) => resolve({ user })
      })
    }
    return Promise.resolve({ user: sessionState.me })
  }),
  AUTH_UNAUTHORIZED_EVENT: "auth:unauthorized",
}))

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/" }),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

vi.mock("@/lib/comments-api", () => ({ createComment: vi.fn(), fetchComments: vi.fn() }))
vi.mock("@/lib/places-api", () => ({ fetchPlaces: vi.fn() }))
vi.mock("@/lib/posts-api", () => ({
  fetchPosts: vi.fn(),
  togglePostLike: vi.fn(),
  fetchFollowingPosts: vi.fn(),
}))

const mockedApiRequest = vi.mocked(apiRequest)
const mockedFetchPlaces = vi.mocked(fetchPlaces)
const mockedFetchPosts = vi.mocked(fetchPosts)

function makePlace(id: string): Place {
  return {
    id,
    name: `Partner Place ${id}`,
    area: "BKK1",
    province: "Phnom Penh",
    category: "Cafe",
    categoryId: "cafe",
    image: "/place.jpg",
    photos: [],
    is24Hours: false,
    isPartnered: true,
    tags: [],
  }
}

function placesPage(items: Place[]): PaginatedPlaces {
  return { items, total: items.length, page: 1, limit: 4, totalPages: 1 }
}

function makePost(index: number, liked = false): Post {
  return {
    id: `post-${index}`,
    userId: "author",
    title: `Post ${index}`,
    description: `Body ${index}`,
    image: "/photo.jpg",
    photos: [],
    location: null,
    locationUrl: null,
    tags: [],
    stats: { likes: liked ? 1 : 0, comments: 0, views: 0, shares: 0 },
    author: {
      id: "author",
      name: "Author",
      handle: "author",
      avatar: null,
      verified: false,
    },
    liked,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  }
}

function postsPage(items: Post[]): PaginatedPosts {
  return {
    items,
    posts: items,
    total: items.length,
    page: 1,
    limit: 4,
    totalPages: 1,
  }
}

function SessionRefreshControl() {
  const { refresh, user } = usePermissions()
  return (
    <>
      <output>{user?.id ?? "guest"}</output>
      <button type="button" onClick={() => void refresh()}>
        Refresh session
      </button>
    </>
  )
}

function renderHome() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <PermissionsProvider>
          <PlanProvider>
            <CommentDraftHandover />
            <SessionRefreshControl />
            <HomeView />
          </PlanProvider>
        </PermissionsProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  )
  return { queryClient, ...result }
}

describe("HomeView characterization (T3 Task 0)", () => {
  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    sessionState.me = null
    sessionState.holdSession = false
    sessionState.releaseSession = null
    mockedApiRequest.mockClear()
    mockedFetchPlaces.mockReset().mockResolvedValue(placesPage([]))
    mockedFetchPosts.mockReset().mockResolvedValue(postsPage([]))
  })

  it("requests partnered places with limit 4 and renders the returned items", async () => {
    mockedFetchPlaces.mockResolvedValue(
      placesPage(Array.from({ length: 5 }, (_, index) => makePlace(String(index + 1)))),
    )
    renderHome()

    await waitFor(() => {
      expect(mockedFetchPlaces).toHaveBeenCalledWith({
        is_partnered: true,
        limit: 4,
      })
    })
    for (let index = 1; index <= 5; index += 1) {
      expect(await screen.findByText(`Partner Place ${index}`)).toBeTruthy()
    }
  })

  it("requests the home feed with page 1 and limit 4", async () => {
    renderHome()

    await waitFor(() => {
      expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 4 })
    })
  })

  it("shows at most 4 feed posts even when the response contains more", async () => {
    mockedFetchPosts.mockResolvedValue(
      postsPage(Array.from({ length: 6 }, (_, index) => makePost(index + 1))),
    )
    renderHome()

    expect(await screen.findByText("Post 1")).toBeTruthy()
    expect(screen.getByText("Post 4")).toBeTruthy()
    expect(screen.queryByText("Post 5")).toBeNull()
    expect(screen.queryByText("Post 6")).toBeNull()
  })

  it("refetches the home feed for the new viewer on an in-place session switch", async () => {
    sessionState.me = {
      id: "user-1",
      name: "User One",
      email: "one@example.com",
      role: "user",
      permissions: [],
    }
    mockedFetchPosts.mockResolvedValue(postsPage([makePost(1, true)]))
    const user = userEvent.setup()
    renderHome()

    expect(await screen.findByText("Post 1")).toBeTruthy()
    expect(await screen.findByText("user-1")).toBeTruthy()
    const callsBeforeSwitch = mockedFetchPosts.mock.calls.length

    sessionState.me = {
      id: "user-2",
      name: "User Two",
      email: "two@example.com",
      role: "user",
      permissions: [],
    }
    mockedFetchPosts.mockResolvedValue(postsPage([makePost(2, false)]))
    await user.click(screen.getByRole("button", { name: "Refresh session" }))

    expect(await screen.findByText("user-2")).toBeTruthy()
    expect(await screen.findByText("Post 2")).toBeTruthy()
    expect(screen.queryByText("Post 1")).toBeNull()
    expect(mockedFetchPosts.mock.calls.length).toBeGreaterThan(callsBeforeSwitch)
  })

  it("holds the feed while the session resolves and never fetches as guest", async () => {
    sessionState.me = {
      id: "user-1",
      name: "User One",
      email: "one@example.com",
      role: "user",
      permissions: [],
    }
    sessionState.holdSession = true

    renderHome()

    // Session still pending: no home-feed request fires at all.
    expect(mockedFetchPosts).not.toHaveBeenCalled()

    await act(async () => {
      sessionState.releaseSession?.(sessionState.me)
    })

    expect(await screen.findByText("user-1")).toBeTruthy()
    await waitFor(() => expect(mockedFetchPosts).toHaveBeenCalledTimes(1))
    expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 4 })
  })
})

describe("HomeView comment drafts across card remounts (T19)", () => {
  const member = (id: string): MockSessionUser => ({
    id,
    name: id,
    email: `${id}@example.com`,
    role: "user",
    permissions: [],
  })

  beforeEach(() => {
    resetCommentDrafts()
    localStorage.setItem("tvna-language", "en")
    Element.prototype.scrollIntoView = vi.fn()
    sessionState.me = null
    sessionState.holdSession = false
    sessionState.releaseSession = null
    mockedFetchPlaces.mockReset().mockResolvedValue(placesPage([]))
    mockedFetchPosts.mockReset().mockResolvedValue(postsPage([makePost(1), makePost(2)]))
    vi.mocked(fetchComments).mockReset().mockResolvedValue([])
    vi.mocked(createComment).mockReset()
  })

  const input = () => screen.getByLabelText<HTMLInputElement>(appEn.feed.commentPlaceholder)
  const send = () =>
    screen.getByRole<HTMLButtonElement>("button", { name: appEn.feed.submitComment })

  async function openCard(user: ReturnType<typeof userEvent.setup>, index = 0) {
    await screen.findByText("Post 2")
    await user.click(screen.getAllByRole("button", { name: appEn.card.comments })[index]!)
  }

  async function closeDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: appEn.feed.closeModal }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  }

  async function changeSession(
    user: ReturnType<typeof userEvent.setup>,
    next: MockSessionUser | null,
  ) {
    sessionState.me = next
    await user.click(screen.getByRole("button", { name: "Refresh session" }))
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe(next?.id ?? "guest"),
    )
  }

  async function expireSession() {
    act(() => {
      window.dispatchEvent(new Event("auth:unauthorized"))
    })
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("guest"))
  }

  it("keeps text typed while signed out after signing in", async () => {
    const user = userEvent.setup()
    renderHome()
    for (const index of [0, 1]) {
      await openCard(user, index)
      await user.type(input(), `Guest words ${index}`)
      await closeDialog(user)
    }

    await changeSession(user, member("user-1"))

    for (const index of [0, 1]) {
      await openCard(user, index)
      expect(input().value).toBe(`Guest words ${index}`)
      await closeDialog(user)
    }
  })

  it("keeps a draft through session expiry and re-login, hidden from others", async () => {
    sessionState.me = member("user-1")
    const user = userEvent.setup()
    renderHome()
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("user-1"))
    await openCard(user)
    await user.type(input(), "My words")
    await closeDialog(user)

    await expireSession()
    await openCard(user)
    expect(input().value).toBe("")
    await closeDialog(user)

    await changeSession(user, member("user-2"))
    await openCard(user)
    expect(input().value).toBe("")
    await closeDialog(user)

    await changeSession(user, member("user-1"))
    await openCard(user)
    expect(input().value).toBe("My words")
  })

  it("keeps a submit pending across a remount and then clears its draft", async () => {
    let resolveComment!: () => void
    vi.mocked(createComment).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveComment = () =>
            resolve({
              id: "c1",
              postId: "post-1",
              text: "My words",
              author: { id: "user-1", name: "user-1", avatar: null },
              createdAt: "2026-01-01T00:00:00Z",
            })
        }),
    )
    sessionState.me = member("user-1")
    const user = userEvent.setup()
    renderHome()
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("user-1"))
    await openCard(user)
    await user.type(input(), "My words")
    await user.click(send())
    await closeDialog(user)

    await expireSession()
    await changeSession(user, member("user-1"))
    await openCard(user)
    expect(input().value).toBe("My words")
    expect(send().disabled).toBe(true)

    await act(async () => resolveComment())
    await waitFor(() => expect(input().value).toBe(""))
    expect(createComment).toHaveBeenCalledTimes(1)
  })
})
