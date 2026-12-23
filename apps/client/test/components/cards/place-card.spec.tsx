import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '@repo/contracts'

import { PlaceCard } from '@/components/cards/place-card'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}))

const basePlace: Place = {
  id: 'place-1',
  name: 'Tatsuya Bookstore Cafe',
  area: 'BKK1',
  province: 'Phnom Penh',
  category: 'Bookstore Cafe',
  categoryId: 'cafe',
  image: '/assets/tsutayabookstore.webp',
  photos: ['/assets/tsutayabookstore.webp'],
  rating: 4.8,
  reviewsCount: 342,
  priceLevel: '$$',
  hours: '8:00 AM - 9:00 PM',
  is24Hours: false,
  isPartnered: true,
  tags: ['cafe', 'books'],
}

function renderCard(overrides: Partial<Place>) {
  return render(
    <LanguageProvider>
      <PlaceCard place={{ ...basePlace, ...overrides }} />
    </LanguageProvider>,
  )
}

describe('PlaceCard 24-hour badge characterization (T14)', () => {
  beforeEach(() => {
    localStorage.setItem('tvna-language', 'en')
  })

  it('shows the badge when is24Hours is true', () => {
    renderCard({ is24Hours: true, hours: null })

    expect(screen.getByText(appEn.card.open24Hours)).toBeTruthy()
  })

  it('shows the badge when hours is "24 Hours" in mixed case', () => {
    renderCard({ is24Hours: false, hours: '24 Hours' })

    expect(screen.getByText(appEn.card.open24Hours)).toBeTruthy()
  })

  it('shows no badge for ordinary opening hours', () => {
    renderCard({ is24Hours: false, hours: '8:00 AM - 9:00 PM' })

    expect(screen.queryByText(appEn.card.open24Hours)).toBeNull()
  })
})
