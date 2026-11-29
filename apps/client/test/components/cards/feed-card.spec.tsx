import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'

import { FeedCard } from '@/components/cards/feed-card'
import type { FeedPost } from '@/data'
import { LanguageProvider } from '@/i18n'

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const navigate = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
}))

const mockPost: FeedPost = {
  id: 'p1',
  title: 'Thrift Tour',
  description: 'Exploring Russian Market',
  image: '/photo.jpg',
  location: 'Russian Market (TTP)',
  timestamp: '2h ago',
  author: {
    name: 'Dara',
    handle: '@dara',
    avatar: 'https://example.com/avatar.jpg',
    verified: true,
  },
  stats: {
    likes: 10,
    views: 100,
    comments: 5,
  },
}

describe('FeedCard', () => {
  const originalNavigator = { ...globalThis.navigator }

  beforeEach(() => {
    localStorage.setItem('tvna-language', 'en')
    navigate.mockReset()
    vi.clearAllMocks()
  })

  afterEach(() => {
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true,
    })
  })

  it('renders post media and author information', () => {
    render(
      <LanguageProvider>
        <FeedCard post={mockPost} variant="full" />
      </LanguageProvider>,
    )

    // Author info
    expect(screen.getByText('Dara')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Dara' })).toBeTruthy()
    expect(screen.getByLabelText(/verified/i)).toBeTruthy()
    expect(screen.getByText(/2h ago/i)).toBeTruthy()
    expect(screen.getByText('Russian Market (TTP)')).toBeTruthy()
    const locationLink = screen.getByRole('link', { name: /Russian Market \(TTP\)/i })
    expect(locationLink.getAttribute('href')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Russian%20Market%20(TTP)',
    )
    expect(locationLink.getAttribute('target')).toBe('_blank')
    expect(locationLink.getAttribute('rel')).toBe('noopener noreferrer')

    // Media
    const img = screen.getByRole('img', { name: 'Thrift Tour' })
    expect(img).toBeTruthy()
    expect(img.getAttribute('src')).toBe('/photo.jpg')
  })

  it('links to custom locationUrl when provided while displaying the friendly name', () => {
    const postWithCustomUrl: FeedPost = {
      ...mockPost,
      location: 'CADT Campus',
      locationUrl: 'https://maps.app.goo.gl/cadt123',
    }

    render(
      <LanguageProvider>
        <FeedCard post={postWithCustomUrl} variant="full" />
      </LanguageProvider>,
    )

    const locationLink = screen.getByRole('link', { name: /CADT Campus/i })
    expect(locationLink.getAttribute('href')).toBe('https://maps.app.goo.gl/cadt123')
    expect(screen.getByText('CADT Campus')).toBeTruthy()
    expect(screen.queryByText('https://maps.app.goo.gl/cadt123')).toBeNull()
  })

  it('allows unauthenticated guests to navigate directly to creator profile', async () => {
    const user = userEvent.setup()
    render(
      <LanguageProvider>
        <FeedCard post={mockPost} />
      </LanguageProvider>,
    )

    const authorBtn = screen.getByRole('button', { name: /Dara/i })
    await user.click(authorBtn)

    expect(navigate).toHaveBeenCalledWith({
      to: '/profile/$handle',
      params: { handle: 'dara' },
    })
  })

  it('toggles like state instantly with an optimistic UI update', async () => {
    const user = userEvent.setup()
    const onLikeToggle = vi.fn()

    render(
      <LanguageProvider>
        <FeedCard post={mockPost} onLikeToggle={onLikeToggle} />
      </LanguageProvider>,
    )

    const likeBtn = screen.getByRole('button', { name: /like/i })
    expect(likeBtn.getAttribute('aria-pressed')).toBe('false')
    expect(likeBtn.textContent).toContain('10')

    // Click to like
    await user.click(likeBtn)

    expect(likeBtn.getAttribute('aria-pressed')).toBe('true')
    expect(likeBtn.textContent).toContain('11')
    expect(onLikeToggle).toHaveBeenCalledWith('p1', true)

    // Click to unlike
    await user.click(likeBtn)

    expect(likeBtn.getAttribute('aria-pressed')).toBe('false')
    expect(likeBtn.textContent).toContain('10')
    expect(onLikeToggle).toHaveBeenCalledWith('p1', false)
  })

  it('supports controlled liked state', async () => {
    const user = userEvent.setup()
    const onLikeToggle = vi.fn()

    const { rerender } = render(
      <LanguageProvider>
        <FeedCard post={mockPost} liked={false} onLikeToggle={onLikeToggle} />
      </LanguageProvider>,
    )

    const likeBtn = screen.getByRole('button', { name: /like/i })
    expect(likeBtn.getAttribute('aria-pressed')).toBe('false')
    expect(likeBtn.textContent).toContain('10')

    await user.click(likeBtn)
    expect(onLikeToggle).toHaveBeenCalledWith('p1', true)

    // Controlled parent updates prop
    rerender(
      <LanguageProvider>
        <FeedCard post={mockPost} liked={true} onLikeToggle={onLikeToggle} />
      </LanguageProvider>,
    )

    expect(screen.getByRole('button', { name: /unlike/i }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /unlike/i }).textContent).toContain('11')
  })

  it('opens native share dialog when navigator.share is available', async () => {
    const user = userEvent.setup()
    const shareMock = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        ...originalNavigator,
        share: shareMock,
      },
      configurable: true,
      writable: true,
    })

    render(
      <LanguageProvider>
        <FeedCard post={mockPost} />
      </LanguageProvider>,
    )

    const shareBtn = screen.getByRole('button', { name: /share/i })
    await user.click(shareBtn)

    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Thrift Tour',
        text: 'Exploring Russian Market',
        url: expect.stringContaining('/feed#p1'),
      }),
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('copies post link to clipboard and shows confirmation toast when navigator.share is unavailable', async () => {
    const user = userEvent.setup()
    const writeTextMock = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        ...originalNavigator,
        share: undefined,
        clipboard: {
          writeText: writeTextMock,
        },
      },
      configurable: true,
      writable: true,
    })

    render(
      <LanguageProvider>
        <FeedCard post={mockPost} />
      </LanguageProvider>,
    )

    const shareBtn = screen.getByRole('button', { name: /share/i })
    await user.click(shareBtn)

    expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('/feed#p1'))
    expect(toast.success).toHaveBeenCalledWith('Post link copied to clipboard')
  })
})
