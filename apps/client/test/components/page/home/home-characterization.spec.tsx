import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { PaginatedPlaces, PaginatedPosts, Place, Post } from "@repo/contracts"

import { HomeView } from "@/components/page/home"
import { LanguageProvider } from "@/i18n"
import { PermissionsProvider, usePermissions } from "@/lib/permissions"
import { PlanProvider } from "@/lib/plan-context"
import { apiRequest } from "@/lib/api"
import { fetchPlaces } from "@/lib/places-api"
import { fetchPosts } from "@/lib/posts-api"

const sessionState = vi.hoisted(() => ({
  me: null as {
    id: string
    name: string
    email: string
    role: string
    permissions: string[]
  } | null,
}))

vi.mock("@/lib/api", () => ({
  apiRequest: vi.fn(async () => ({ user: sessionState.me })),
  AUTH_UNAUTHORIZED_EVENT: "auth:unauthorized",
}))

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/" }),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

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

  it("keeps the existing home-feed response on an in-place session switch", async () => {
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

    await waitFor(() => expect(mockedFetchPosts).toHaveBeenCalledTimes(1))
    expect(await screen.findByText("Post 1")).toBeTruthy()
    expect(await screen.findByText("user-1")).toBeTruthy()
    const likeButton = screen.getByRole("button", { name: /unlike/i })
    expect(likeButton.getAttribute("aria-pressed")).toBe("true")

    sessionState.me = {
      id: "user-2",
      name: "User Two",
      email: "two@example.com",
      role: "user",
      permissions: [],
    }
    await user.click(screen.getByRole("button", { name: "Refresh session" }))

    expect(await screen.findByText("user-2")).toBeTruthy()
    await waitFor(() => expect(mockedApiRequest).toHaveBeenCalledTimes(2))
    expect(mockedFetchPosts).toHaveBeenCalledTimes(1)
    expect(likeButton.getAttribute("aria-pressed")).toBe("true")
  })
})
