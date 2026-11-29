import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { FeedPage } from "@/components/page/feed"
import { LanguageProvider } from "@/i18n"
import { appEn } from "@/i18n/app-en"
import { fetchPosts } from "@/lib/posts-api"

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

vi.mock("@/lib/posts-api", () => ({
  fetchPosts: vi.fn(),
  togglePostLike: vi.fn(),
}))

const mockedFetchPosts = vi.mocked(fetchPosts)

const mockPosts = [
  {
    id: "post-1",
    userId: "user-1",
    title: "1000 bags of smile",
    description: "Tv cadt help ke klas tv kom dek teas ot pyouch pek all nop — come volunteer this weekend with our community!",
    image: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371401/mlyjpjlbxmpni0ocrntj.webp",
    photos: [],
    location: "CADT, Chroy Changvar",
    tags: ["#Community", "#Volunteer", "#PhnomPenh"],
    stats: { likes: 210, comments: 18, views: 2400, shares: 0 },
    author: {
      id: "user-1",
      name: "Chayy",
      handle: "@chayy",
      avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371402/idk9v1n9ksgkgzpwi2vt.webp",
      verified: true,
    },
    liked: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "post-2",
    userId: "user-2",
    title: "klengofvitage - Russian Market Thrift",
    description: "Vintage finds and aesthetic clothes around Toul Tom Poung.",
    image: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371413/wey8blcdq5bsni9y5rkj.webp",
    photos: [],
    location: "Russian Market, Phnom Penh",
    tags: ["#Thrift", "#Fashion"],
    stats: { likes: 145, comments: 8, views: 1850, shares: 0 },
    author: {
      id: "user-2",
      name: "Sophea",
      handle: "@sophea",
      avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371405/rca5e1q6dy4cqhwtzuhi.webp",
      verified: false,
    },
    liked: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]

describe("FeedPage", () => {
  beforeEach(() => {
    localStorage.setItem("tvna-language", "en")
    vi.clearAllMocks()
  })

  it("renders the 3-column community feed layout with posts and activity", async () => {
    mockedFetchPosts.mockResolvedValueOnce({
      items: mockPosts,
      posts: mockPosts,
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
    })

    render(
      <LanguageProvider>
        <FeedPage />
      </LanguageProvider>,
    )

    // Verify community posts loaded from API
    expect(await screen.findByText("1000 bags of smile")).toBeDefined()
    expect(screen.getByText("klengofvitage - Russian Market Thrift")).toBeDefined()

    // Verify notifications & latest news
    expect(screen.getAllByText(appEn.feed.notificationsTitle).length).toBeGreaterThan(0)
    expect(screen.getAllByText(appEn.feed.latestNews).length).toBeGreaterThan(0)

    // Verify mobile tabs
    expect(screen.getByRole("tab", { name: "Feed" })).toBeTruthy()
    expect(screen.getByRole("tab", { name: "Notifications" })).toBeTruthy()
    expect(screen.getByRole("tab", { name: "Latest news" })).toBeTruthy()
  })
})
