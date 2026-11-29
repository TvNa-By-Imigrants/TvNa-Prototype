import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { FeedCard } from '@/components/cards/feed-card'
import type { FeedPost } from '@/data'
import { LanguageProvider } from '@/i18n'

const navigate = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
}))

const mockPost: FeedPost = {
  id: 'p1',
  title: 'Thrift Tour',
  description: 'Exploring Russian Market',
  image: '/photo.jpg',
  author: {
    name: 'Dara',
    handle: '@dara',
  },
  stats: {
    likes: 10,
    views: 100,
    comments: 5,
  },
}

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  navigate.mockReset()
})

describe('FeedCard', () => {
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
})
