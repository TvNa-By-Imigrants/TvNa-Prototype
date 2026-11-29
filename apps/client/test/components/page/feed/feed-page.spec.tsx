import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { FeedPage } from "@/components/page/feed"
import { LanguageProvider } from "@/i18n"
import { appEn } from "@/i18n/app-en"

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

describe("FeedPage", () => {
  it("renders the 3-column community feed layout with posts and activity", () => {
    localStorage.setItem("tvna-language", "en")
    render(
      <LanguageProvider>
        <FeedPage />
      </LanguageProvider>,
    )

    // Verify community posts
    expect(screen.getAllByText("1000 bags of smile").length).toBeGreaterThan(0)
    expect(screen.getAllByText("klengofvitage - Russian Market Thrift").length).toBeGreaterThan(0)

    // Verify notifications & latest news
    expect(screen.getAllByText(appEn.feed.notificationsTitle).length).toBeGreaterThan(0)
    expect(screen.getAllByText(appEn.feed.latestNews).length).toBeGreaterThan(0)

    // Verify mobile tabs
    expect(screen.getByRole("tab", { name: "Feed" })).toBeTruthy()
    expect(screen.getByRole("tab", { name: "Notifications" })).toBeTruthy()
    expect(screen.getByRole("tab", { name: "Latest news" })).toBeTruthy()
  })
})
