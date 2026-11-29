import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { FeedPage } from '@/components/page/feed'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

describe('FeedPage', () => {
  it('renders the community feed title, subtitle, and feed posts', () => {
    localStorage.setItem('tvna-language', 'en')
    render(
      <LanguageProvider>
        <FeedPage />
      </LanguageProvider>,
    )

    expect(screen.getByRole('heading', { name: appEn.discovery.feedTitle })).toBeTruthy()
    expect(screen.getByText(appEn.discovery.feedSubtitle)).toBeTruthy()
    expect(screen.getByText('1000 bags of smile')).toBeTruthy()
    expect(screen.getByText('klengofvitage - Russian Market Thrift')).toBeTruthy()
  })
})
