import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { HeroBanner } from '@/components/page/home/hero-banner'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { appKm } from '@/i18n/app-km'

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}))

function renderBanner() {
  return render(
    <LanguageProvider>
      <HeroBanner />
    </LanguageProvider>,
  )
}

describe('HeroBanner slide copy', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders the English brand headline and tagline', () => {
    localStorage.setItem('tvna-language', 'en')
    renderBanner()

    expect(
      screen.getByRole('heading', { name: appEn.discovery.heroHeadline }),
    ).toBeTruthy()
    expect(screen.getByText(appEn.discovery.heroTagline)).toBeTruthy()
  })

  it('renders the Khmer brand headline and tagline', () => {
    localStorage.setItem('tvna-language', 'km')
    renderBanner()

    expect(
      screen.getByRole('heading', { name: appKm.discovery.heroHeadline }),
    ).toBeTruthy()
    expect(screen.getByText(appKm.discovery.heroTagline)).toBeTruthy()
  })

  it('renders a partner slide with its literal headline', () => {
    localStorage.setItem('tvna-language', 'en')
    renderBanner()

    expect(
      screen.getByRole('heading', { name: 'Tatsuya Bookstore Cafe' }),
    ).toBeTruthy()
  })
})
