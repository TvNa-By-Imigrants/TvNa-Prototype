import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ProfilePage } from '@/components/page/profile'
import { ApiRequestError } from '@/lib/api'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { fetchPlans } from '@/lib/plans-api'
import { fetchFollowStatus, toggleFollow } from '@/lib/follows-api'
import { fetchPosts } from '@/lib/posts-api'
import { ProfileProvider } from '@/lib/profile-context'
import { fetchUserProfile } from '@/lib/users-api'

const navigate = vi.fn()
const mockOpenAuthDialog = vi.fn()
const session = vi.hoisted(() => ({ user: null as unknown }))

vi.mock('@/lib/plans-api', () => ({
  fetchPlans: vi.fn(),
}))

vi.mock('@/lib/follows-api', () => ({
  fetchFollowStatus: vi.fn(),
  toggleFollow: vi.fn(),
}))

vi.mock('@/lib/posts-api', () => ({
  fetchPosts: vi.fn(),
}))

vi.mock('@/lib/users-api', () => ({
  fetchUserProfile: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: ReactNode }) => <a>{children}</a>,
  useNavigate: () => navigate,
  useRouterState: ({ select }: { select?: (state: unknown) => unknown }) =>
    select ? select({ location: { pathname: '/profile' } }) : { location: { pathname: '/profile' } },
}))

vi.mock('@/lib/auth-dialog', () => ({
  openAuthDialog: (...args: unknown[]) => mockOpenAuthDialog(...args),
}))

vi.mock('@/lib/permissions', () => {
  const permissions = () => ({
    user: session.user,
    permissions: [],
    isLoading: false,
    has: () => false,
    refresh: vi.fn(),
  })
  return {
    usePermissions: permissions,
    useOptionalPermissions: permissions,
  }
})

const mockedFetchPlans = vi.mocked(fetchPlans)
const mockedFetchUserProfile = vi.mocked(fetchUserProfile)
const mockedFetchFollowStatus = vi.mocked(fetchFollowStatus)
const mockedToggleFollow = vi.mocked(toggleFollow)
const mockedFetchPosts = vi.mocked(fetchPosts)

const daraPosts = [
  {
    id: 'post-1',
    userId: 'u1',
    title: 'Dara first post',
    description: 'First post body',
    image: 'https://example.com/1.jpg',
    photos: [],
    location: null,
    locationUrl: null,
    tags: [],
    stats: { likes: 1, comments: 0, views: 10, shares: 0 },
    author: {
      id: 'u1',
      name: 'Dara',
      handle: '@dara',
      avatar: 'https://example.com/dara.jpg',
      verified: true,
    },
    liked: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'post-2',
    userId: 'u1',
    title: 'Dara second post',
    description: 'Second post body',
    image: 'https://example.com/2.jpg',
    photos: [],
    location: null,
    locationUrl: null,
    tags: [],
    stats: { likes: 2, comments: 0, views: 20, shares: 0 },
    author: {
      id: 'u1',
      name: 'Dara',
      handle: '@dara',
      avatar: 'https://example.com/dara.jpg',
      verified: true,
    },
    liked: false,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  },
]

function renderProfile(handle: string) {
  return render(
    <LanguageProvider>
      <ProfileProvider>
        <ProfilePage handle={handle} />
      </ProfileProvider>
    </LanguageProvider>,
  )
}

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  session.user = null
  navigate.mockReset()
  mockOpenAuthDialog.mockReset()
  mockedFetchPlans.mockReset().mockResolvedValue({
    plans: [
      {
        id: 'plan-1',
        title: 'Weekend in Phnom Penh',
        items: [
          { placeId: 'place-1' },
          { placeId: 'place-2' },
          { placeId: 'place-3' },
          { placeId: 'place-4' },
        ],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-03-24T00:00:00.000Z',
      },
    ],
  } as never)
  mockedFetchUserProfile.mockReset().mockResolvedValue({
    id: 'u1',
    name: 'Dara',
    firstName: null,
    lastName: null,
    image: null,
    bio: null,
    location: null,
    createdAt: '2026-01-01T00:00:00.000Z',
  })
  mockedFetchFollowStatus.mockReset().mockResolvedValue({ following: false })
  let followState = false
  mockedToggleFollow.mockReset().mockImplementation(async () => {
    followState = !followState
    return {
      following: followState,
      followersCount: followState ? 1 : 0,
      followingCount: 1,
    }
  })
  mockedFetchPosts.mockReset().mockResolvedValue({
    items: daraPosts,
    posts: daraPosts,
    total: daraPosts.length,
    page: 1,
    limit: 100,
    totalPages: 1,
  } as never)
})

describe('ProfilePage', () => {
  it('shows the owner CTA, derived posts, and a Saved Plans tab', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    renderProfile('dara')

    expect(await screen.findByRole('button', { name: appEn.profile.editProfile })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Saved Plans/i })).toBeTruthy()
    expect(screen.getByText('Dara first post')).toBeTruthy()
    expect(screen.getByText('Dara second post')).toBeTruthy()

    await user.click(screen.getByRole('tab', { name: /Saved Plans/i }))
    expect(screen.getByText(appEn.profile.privateNote)).toBeTruthy()
    expect(await screen.findByText('Weekend in Phnom Penh')).toBeTruthy()
    expect(mockedFetchPlans).toHaveBeenCalledOnce()
  })

  it('renders the not-found page when the backend profile is missing', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    mockedFetchUserProfile.mockRejectedValueOnce(
      new ApiRequestError('User not found', 'USER_NOT_FOUND', 404),
    )
    renderProfile('nonexistent_user')

    expect(await screen.findByRole('heading', { name: appEn.notFound.title })).toBeTruthy()
    expect(screen.getByRole('button', { name: appEn.notFound.backHome })).toBeTruthy()
  })

  it('renders posts using the live profile avatar', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    mockedFetchUserProfile.mockResolvedValueOnce({
      id: 'u1',
      name: 'Dara',
      firstName: null,
      lastName: null,
      image: 'https://cdn.test/dara-live.png',
      bio: null,
      location: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    const view = renderProfile('dara')

    await waitFor(() =>
      expect(
        view.container.querySelector('img[src="https://cdn.test/dara-live.png"]'),
      ).not.toBeNull(),
    )
  })

  it('hydrates the owner bio and location from the backend profile', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    mockedFetchUserProfile.mockResolvedValueOnce({
      id: 'u1',
      name: 'Dara',
      firstName: null,
      lastName: null,
      image: null,
      bio: 'Persisted bio',
      location: 'Persisted location',
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    renderProfile('dara')

    expect(await screen.findByText('Persisted bio')).toBeTruthy()
    expect(screen.getByText('Persisted location')).toBeTruthy()
  })

  it('hides Saved Plans for a visitor and prompts login when clicking Follow', async () => {
    mockedFetchUserProfile.mockResolvedValueOnce({
      id: 'u2',
      name: 'Sophea',
      firstName: null,
      lastName: null,
      image: null,
      bio: null,
      location: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    const user = userEvent.setup()
    renderProfile('sophea')

    const followBtn = await screen.findByRole('button', { name: appEn.profile.follow })
    expect(screen.queryByRole('tab', { name: /Saved Plans/i })).toBeNull()
    expect(mockedFetchPlans).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: appEn.profile.back })).toBeTruthy()

    await user.click(followBtn)
    expect(mockOpenAuthDialog).toHaveBeenCalledWith('login')
    expect(screen.queryByRole('button', { name: appEn.profile.following })).toBeNull()
    expect(mockedFetchPlans).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: appEn.profile.back }))
    expect(navigate).toHaveBeenCalledWith({ to: '/feed' })
  })

  it('shows a saved-plan load error and retries the request', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    mockedFetchPlans.mockRejectedValueOnce(new Error('Network unavailable'))
    const user = userEvent.setup()
    renderProfile('dara')

    const tab = await screen.findByRole('tab', { name: /Saved Plans/i })
    await user.click(tab)
    expect((await screen.findByRole('alert')).textContent).toContain(
      appEn.profile.plansLoadError,
    )
    await user.click(screen.getByRole('button', { name: appEn.profile.retry }))

    expect(await screen.findByText('Weekend in Phnom Penh')).toBeTruthy()
    expect(mockedFetchPlans).toHaveBeenCalledTimes(2)
  })

  it('allows authenticated visitor to toggle Follow', async () => {
    session.user = { id: 'u2', name: 'Other User' }
    mockedFetchUserProfile.mockResolvedValueOnce({
      id: 'u3',
      name: 'Sophea',
      firstName: null,
      lastName: null,
      image: null,
      bio: null,
      location: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    const user = userEvent.setup()
    renderProfile('sophea')

    const followBtn = await screen.findByRole('button', { name: appEn.profile.follow })
    await user.click(followBtn)
    expect(mockOpenAuthDialog).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: appEn.profile.following })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: appEn.profile.following }))
    expect(screen.getByRole('button', { name: appEn.profile.follow })).toBeTruthy()
  })

  it('does not leak saved plans when switching to a public profile', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    const view = renderProfile('dara')

    const tab = await screen.findByRole('tab', { name: /Saved Plans/i })
    await user.click(tab)
    expect(await screen.findByText('Weekend in Phnom Penh')).toBeTruthy()

    // Same route, new handle: the component instance is preserved, so local
    // state would leak without the reset/guard.
    mockedFetchUserProfile.mockResolvedValueOnce({
      id: 'u2',
      name: 'Sophea',
      firstName: null,
      lastName: null,
      image: null,
      bio: null,
      location: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    view.rerender(
      <LanguageProvider>
        <ProfileProvider>
          <ProfilePage handle="sophea" />
        </ProfileProvider>
      </LanguageProvider>,
    )

    await screen.findByRole('heading', { name: 'Sophea' })
    expect(screen.queryByText(appEn.profile.privateNote)).toBeNull()
    expect(screen.queryByText('Weekend in Phnom Penh')).toBeNull()
    expect(screen.queryByRole('tab', { name: /Saved Plans/i })).toBeNull()
  })

  it('renders a skeleton while fetching an unseeded profile', async () => {
    let resolveProfile!: (value: any) => void
    mockedFetchUserProfile.mockImplementationOnce(
      () => new Promise((resolve) => { resolveProfile = resolve }),
    )
    const view = renderProfile('unknown_user')

    expect(screen.getByTestId('profile-skeleton')).toBeTruthy()
    resolveProfile({
      id: 'u-unknown',
      name: 'Unknown User',
      handle: 'unknown_user',
      firstName: null,
      lastName: null,
      image: null,
      bio: 'New bio',
      location: 'New location',
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    expect(await screen.findByRole('heading', { name: 'Unknown User' })).toBeTruthy()
    expect(view.container.querySelector('[data-testid="profile-skeleton"]')).toBeNull()
  })
})
