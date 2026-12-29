import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '@repo/contracts'

import { PlaceCard } from '@/components/cards/place-card'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'

const navigate = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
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

describe('PlaceCard Go Now', () => {
  const googleMapsUrl = 'https://maps.app.goo.gl/AbC123'
  const name = `Go Now to ${basePlace.name}`

  function renderGoNow(
    place: Partial<Place>,
    props: Partial<React.ComponentProps<typeof PlaceCard>> = {},
  ) {
    const onClick = vi.fn()
    render(
      <LanguageProvider>
        <PlaceCard place={{ ...basePlace, ...place }} onClick={onClick} {...props} />
      </LanguageProvider>,
    )
    return { onClick, user: userEvent.setup() }
  }

  beforeEach(() => {
    navigate.mockClear()
    localStorage.setItem('tvna-language', 'en')
  })

  it('is a link to the saved Google Maps link that does not open the card', async () => {
    const onViewOnMap = vi.fn()
    const { onClick, user } = renderGoNow({ googleMapsUrl }, { onViewOnMap })

    const link = screen.getByRole('link', { name })
    expect(link.getAttribute('href')).toBe(googleMapsUrl)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link.textContent).toBe(appEn.card.goNow)

    await user.click(link)
    link.focus()
    await user.keyboard('{Enter}')

    expect(onClick).not.toHaveBeenCalled()
    expect(onViewOnMap).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('is styled the same with a link as without one', () => {
    renderGoNow({ googleMapsUrl })
    renderGoNow({ googleMapsUrl: null })

    const link = screen.getByRole('link', { name })
    expect(link.className).toBe(screen.getByRole('button', { name }).className)
  })

  it('opens the in-app map for a place without a link, not the card', async () => {
    const { onClick, user } = renderGoNow({ googleMapsUrl: null })

    expect(screen.queryByRole('link')).toBeNull()
    await user.click(screen.getByRole('button', { name }))

    expect(navigate).toHaveBeenCalledWith({ to: '/map', search: { place: basePlace.id } })
    expect(onClick).not.toHaveBeenCalled()
  })

  it('uses onViewOnMap for a place without a link, by keyboard too', async () => {
    const onViewOnMap = vi.fn()
    const { onClick, user } = renderGoNow({}, { onViewOnMap })

    screen.getByRole('button', { name }).focus()
    await user.keyboard('{Enter}')

    expect(onViewOnMap).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('is named after the place in Khmer', () => {
    localStorage.setItem('tvna-language', 'km')
    renderGoNow({ googleMapsUrl })

    expect(screen.getByRole('link', { name: `ទៅឥឡូវ៖ ${basePlace.name}` })).toBeTruthy()
  })
})
