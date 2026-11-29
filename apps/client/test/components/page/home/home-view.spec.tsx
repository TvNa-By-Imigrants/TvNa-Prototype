import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { HomeView } from '@/components/page/home'
import { LanguageProvider } from '@/i18n'
import { PlanProvider } from '@/lib/plan-context'
import { fetchPlaces } from '@/lib/places-api'
import { fetchPosts } from '@/lib/posts-api'

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

vi.mock('@/lib/places-api', () => ({
  fetchPlaces: vi.fn(),
}))

vi.mock('@/lib/posts-api', () => ({
  fetchPosts: vi.fn(),
}))

const mockedFetchPlaces = vi.mocked(fetchPlaces)
const mockedFetchPosts = vi.mocked(fetchPosts)

function renderHomeView() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <PlanProvider>
          <HomeView />
        </PlanProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  )
}

describe('HomeView', () => {
  beforeEach(() => {
    mockedFetchPlaces.mockReset()
    mockedFetchPosts.mockReset().mockResolvedValue({
      items: [],
      posts: [],
      total: 0,
      page: 1,
      limit: 4,
      totalPages: 0,
    } as never)
  })

  it('renders skeleton placeholders while Places to Hang Out is loading', () => {
    mockedFetchPlaces.mockReturnValue(new Promise(() => {}))
    const view = renderHomeView()

    const skeletons = view.container.querySelectorAll('[data-slot="place-card-skeleton"]')
    expect(skeletons.length).toBe(4)
  })

  it('renders place cards when Places to Hang Out data is loaded', async () => {
    mockedFetchPlaces.mockResolvedValueOnce({
      items: [
        {
          id: 'place-1',
          name: 'Partner Cafe 1',
          area: 'BKK1',
          province: 'Phnom Penh',
          category: 'Cafe',
          categoryId: 'cafe',
          image: '/assets/cafe.webp',
          photos: ['/assets/cafe.webp'],
          rating: 4.8,
          reviewsCount: 120,
          priceLevel: '$$',
          hours: '8:00 AM - 9:00 PM',
          is24Hours: false,
          isPartnered: true,
          tags: ['cafe'],
        },
      ],
      nextCursor: null,
    } as never)

    const view = renderHomeView()

    expect(await screen.findByText('Partner Cafe 1')).toBeTruthy()
    const skeletons = view.container.querySelectorAll('[data-slot="place-card-skeleton"]')
    expect(skeletons.length).toBe(0)
  })
})
