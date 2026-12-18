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
import { ProfileProvider, useProfileContext } from '@/lib/profile-context'
import { fetchUserProfile } from '@/lib/users-api'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useLanguage } from '@/i18n'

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
  Link: ({ children, to }: { children?: ReactNode; to?: string }) => (
    <a href={to}>{children}</a>
  ),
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

function StoreProbe({ handle }: { handle: string }) {
  const { getProfile, updateProfile } = useProfileContext()
  const { toggleLanguage } = useLanguage()
  return (
    <>
      <output data-testid="store-profile">
        {JSON.stringify(getProfile(handle) ?? null)}
      </output>
      <button type="button" onClick={() => updateProfile(handle, { bio: 'Edited bio' })}>
        edit-bio
      </button>
      <button type="button" onClick={toggleLanguage}>
        toggle-language
      </button>
    </>
  )
}

function profileTree(
  handle: string,
  queryClient: QueryClient,
  showPage = true,
  keyed = false,
) {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <ProfileProvider>
          {showPage
            ? keyed
              ? <ProfilePage key={handle} handle={handle} />
              : <ProfilePage handle={handle} />
            : null}
          <StoreProbe handle={handle} />
        </ProfileProvider>
      </LanguageProvider>
    </QueryClientProvider>
  )
}

function renderProfile(
  handle: string,
  options?: { staleTime?: number; keyed?: boolean },
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: options?.staleTime ?? 0 },
    },
  })
  const view = render(profileTree(handle, queryClient, true, options?.keyed))
  return {
    ...view,
    rerenderHandle: (next: string) =>
      view.rerender(profileTree(next, queryClient, true, options?.keyed)),
    rerenderPage: (showPage: boolean) =>
      view.rerender(profileTree(handle, queryClient, showPage, options?.keyed)),
  }
}

function storedProfile() {
  return JSON.parse(screen.getByTestId('store-profile').textContent ?? 'null')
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
    view.rerenderHandle('sophea')

    await screen.findByRole('heading', { name: 'Sophea' })
    expect(screen.queryByText(appEn.profile.privateNote)).toBeNull()
    expect(screen.queryByText('Weekend in Phnom Penh')).toBeNull()
    expect(screen.queryByRole('tab', { name: /Saved Plans/i })).toBeNull()
  })

  it('renders a skeleton while fetching an unseeded profile', async () => {
    let resolveProfile!: (value: Awaited<ReturnType<typeof fetchUserProfile>>) => void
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

describe('ProfilePage profile-by-handle characterization', () => {
  const sophea = {
    id: 'u2',
    name: 'Sophea',
    handle: 'sophea',
    firstName: null,
    lastName: null,
    image: 'https://cdn.test/sophea.png',
    bio: 'Sophea bio',
    location: 'Siem Reap',
    followersCount: 12,
    followingCount: 3,
    createdAt: '2026-03-15T12:00:00.000Z',
  }

  it('requests the route handle and maps the response into the profile store', async () => {
    mockedFetchUserProfile.mockResolvedValue(sophea)
    renderProfile('sophea')

    await screen.findByRole('heading', { name: 'Sophea' })
    expect(mockedFetchUserProfile).toHaveBeenCalledWith('sophea')
    expect(storedProfile()).toMatchObject({
      handle: 'sophea',
      name: 'Sophea',
      owner: false,
      avatar: 'https://cdn.test/sophea.png',
      bio: 'Sophea bio',
      bioKm: 'Sophea bio',
      location: 'Siem Reap',
      locationKm: 'Siem Reap',
      joined: 'March 2026',
      followers: 12,
      following: 3,
    })
  })

  it('marks the store entry as owner only when the profile id matches the viewer', async () => {
    session.user = { id: 'u2', name: 'Sophea' }
    mockedFetchUserProfile.mockResolvedValue(sophea)
    renderProfile('sophea')

    await waitFor(() => expect(storedProfile()?.owner).toBe(true))
  })

  it('is not owner for a different signed-in viewer', async () => {
    session.user = { id: 'u9', name: 'Other' }
    mockedFetchUserProfile.mockResolvedValue(sophea)
    renderProfile('sophea')

    await screen.findByRole('heading', { name: 'Sophea' })
    await waitFor(() => expect(storedProfile()?.name).toBe('Sophea'))
    expect(storedProfile().owner).toBe(false)
  })

  it('recomputes owner when the signed-in user changes', async () => {
    session.user = { id: 'u9', name: 'Other' }
    mockedFetchUserProfile.mockResolvedValue(sophea)
    const view = renderProfile('sophea')

    await waitFor(() => expect(storedProfile()?.name).toBe('Sophea'))
    expect(storedProfile().owner).toBe(false)

    session.user = { id: 'u2', name: 'Sophea' }
    view.rerenderHandle('sophea')

    await waitFor(() => expect(storedProfile()?.owner).toBe(true))
  })

  it('formats the joined date with the Khmer locale', async () => {
    localStorage.setItem('tvna-language', 'km')
    mockedFetchUserProfile.mockResolvedValue(sophea)
    renderProfile('sophea')

    const expected = new Intl.DateTimeFormat('km-KH', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(sophea.createdAt))
    await waitFor(() => expect(storedProfile()?.joined).toBe(expected))
    expect(expected).not.toBe('March 2026')
  })

  it('renders the not-found page for a non-404 request failure', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockedFetchUserProfile.mockRejectedValueOnce(new Error('Network down'))
    renderProfile('sophea')

    expect(await screen.findByRole('heading', { name: appEn.notFound.title })).toBeTruthy()
    expect(consoleError).toHaveBeenCalledWith(
      'Could not load the profile',
      expect.any(Error),
    )
    consoleError.mockRestore()
  })

  it('requests follow status for a signed-in non-owner once the target id is known', async () => {
    session.user = { id: 'u9', name: 'Other' }
    mockedFetchUserProfile.mockResolvedValue(sophea)
    renderProfile('sophea')

    await waitFor(() => expect(mockedFetchFollowStatus).toHaveBeenCalledWith('u2'))
  })

  it('does not request follow status for the owner or a guest', async () => {
    session.user = { id: 'u2', name: 'Sophea' }
    mockedFetchUserProfile.mockResolvedValue(sophea)
    const view = renderProfile('sophea')
    await screen.findByRole('button', { name: appEn.profile.editProfile })
    expect(mockedFetchFollowStatus).not.toHaveBeenCalled()
    view.unmount()

    session.user = null
    renderProfile('sophea')
    await screen.findByRole('button', { name: appEn.profile.follow })
    expect(mockedFetchFollowStatus).not.toHaveBeenCalled()
  })

  it('requests saved plans only after the owner opens the saved tab', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    renderProfile('dara')

    const tab = await screen.findByRole('tab', { name: /Saved Plans/i })
    expect(mockedFetchPlans).not.toHaveBeenCalled()
    await user.click(tab)
    await waitFor(() => expect(mockedFetchPlans).toHaveBeenCalledOnce())
  })

  it('requests the first 100 posts for the profile post list', async () => {
    renderProfile('dara')

    await screen.findByText('Dara first post')
    expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 100 })
  })
})

describe('ProfilePage adapter regression (T4 review C1)', () => {
  it('keeps an edited bio after toggling language', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    mockedFetchUserProfile.mockResolvedValue({
      id: 'u1',
      name: 'Dara',
      firstName: null,
      lastName: null,
      image: null,
      bio: 'Old bio',
      location: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    const user = userEvent.setup()
    renderProfile('dara', { staleTime: 30_000 })

    await waitFor(() => expect(storedProfile()?.bio).toBe('Old bio'))

    // Same store write EditProfileDialog performs after a save.
    await user.click(screen.getByRole('button', { name: 'edit-bio' }))
    await waitFor(() => expect(storedProfile()?.bio).toBe('Edited bio'))

    // The adapter must reformat `joined`, not reapply the stale cached bio.
    await user.click(screen.getByRole('button', { name: 'toggle-language' }))
    expect(storedProfile().bio).toBe('Edited bio')
  })

  it('keeps a new follower count after a follow and a remount', async () => {
    session.user = { id: 'u2', name: 'Other' }
    let serverFollowers = 10
    mockedFetchUserProfile.mockImplementation(async () => ({
      id: 'u3',
      name: 'Sophea',
      firstName: null,
      lastName: null,
      image: null,
      bio: null,
      location: null,
      followersCount: serverFollowers,
      followingCount: 3,
      createdAt: '2026-01-01T00:00:00.000Z',
    }))
    mockedToggleFollow.mockImplementation(async () => {
      serverFollowers = 11
      return { following: true, followersCount: 11, followingCount: 1 }
    })

    const user = userEvent.setup()
    const view = renderProfile('sophea', { staleTime: 30_000 })

    await user.click(await screen.findByRole('button', { name: appEn.profile.follow }))
    await waitFor(() => expect(storedProfile()?.followers).toBe(11))

    // Simulate leaving the profile and returning, keeping the provider tree
    // and query cache alive so a stale entry would otherwise be reapplied.
    view.rerenderPage(false)
    view.rerenderPage(true)

    await waitFor(() => expect(storedProfile()?.name).toBe('Sophea'))
    expect(storedProfile().followers).toBe(11)
  })

  it('re-requests follow status when returning to a cached profile on handle change', async () => {
    // A signed-in viewer who is not the owner of either profile.
    session.user = { id: 'u9', name: 'Other' }
    mockedFetchUserProfile.mockImplementation(async (handle: string) =>
      handle === 'sophea'
        ? {
            id: 'u2',
            name: 'Sophea',
            firstName: null,
            lastName: null,
            image: null,
            bio: null,
            location: null,
            createdAt: '2026-01-01T00:00:00.000Z',
          }
        : {
            id: 'u1',
            name: 'Dara',
            firstName: null,
            lastName: null,
            image: null,
            bio: null,
            location: null,
            createdAt: '2026-01-01T00:00:00.000Z',
          },
    )

    // Mount through a keyed wrapper the same way routes/profile.$handle.tsx
    // renders, so a handle change remounts the page (otherwise the bug is
    // invisible to the test).
    const view = renderProfile('sophea', { staleTime: 30_000, keyed: true })
    await waitFor(() =>
      expect(mockedFetchFollowStatus).toHaveBeenLastCalledWith('u2'),
    )

    view.rerenderHandle('dara')
    await waitFor(() =>
      expect(mockedFetchFollowStatus).toHaveBeenLastCalledWith('u1'),
    )

    // Returning to the cached `sophea` must restore targetUserId and re-request
    // follow status via a fresh mount.
    view.rerenderHandle('sophea')
    await waitFor(() =>
      expect(mockedFetchFollowStatus).toHaveBeenLastCalledWith('u2'),
    )
  })
})

describe('ProfilePage section characterization (T9)', () => {
  it('shows the empty-posts state and the Explore places CTA', async () => {
    mockedFetchPosts.mockResolvedValue({
      items: [],
      posts: [],
      total: 0,
      page: 1,
      limit: 100,
      totalPages: 0,
    } as never)
    renderProfile('dara')

    expect(await screen.findByText(appEn.profile.emptyPostsTitle)).toBeTruthy()
    expect(screen.getByText(appEn.profile.emptyPostsBody)).toBeTruthy()
    const cta = screen.getByRole('link', {
      name: appEn.profile.explorePlaces,
    })
    expect(cta.getAttribute('href')).toBe('/place')
  })

  it('shows the empty saved-plans state after the owner opens Saved', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    mockedFetchPlans.mockResolvedValue({ plans: [] } as never)
    const user = userEvent.setup()
    renderProfile('dara')

    const tab = await screen.findByRole('tab', { name: /Saved Plans/i })
    await user.click(tab)

    expect(await screen.findByText(appEn.profile.emptyPlansTitle)).toBeTruthy()
    expect(screen.getByText(appEn.profile.emptyPlansBody)).toBeTruthy()
    expect(screen.getByText(appEn.profile.privateNote)).toBeTruthy()
  })

  it('returns to the posts panel when switching back from Saved', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    renderProfile('dara')

    await user.click(await screen.findByRole('tab', { name: /Saved Plans/i }))
    expect(await screen.findByText('Weekend in Phnom Penh')).toBeTruthy()

    await user.click(
      screen.getByRole('tab', { name: appEn.profile.tabPosts }),
    )

    expect(screen.getByText('Dara first post')).toBeTruthy()
    expect(screen.getByText('Dara second post')).toBeTruthy()
    expect(screen.queryByText('Weekend in Phnom Penh')).toBeNull()
  })

  it('marks the active tab with aria-selected and data-active', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    renderProfile('dara')

    const postsTab = await screen.findByRole('tab', {
      name: appEn.profile.tabPosts,
    })
    const savedTab = screen.getByRole('tab', { name: /Saved Plans/i })

    expect(postsTab.getAttribute('aria-selected')).toBe('true')
    expect(savedTab.getAttribute('aria-selected')).toBe('false')
    expect(postsTab.getAttribute('data-active')).toBe('')
    expect(savedTab.getAttribute('data-active')).toBeNull()

    await user.click(savedTab)

    expect(savedTab.getAttribute('aria-selected')).toBe('true')
    expect(postsTab.getAttribute('aria-selected')).toBe('false')
    expect(savedTab.getAttribute('data-active')).toBe('')
    expect(postsTab.getAttribute('data-active')).toBeNull()
  })

  it('shows the saved plan stop count and the formatted update date', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    renderProfile('dara')

    await user.click(await screen.findByRole('tab', { name: /Saved Plans/i }))

    expect(await screen.findByText('4 stops · Updated Mar 24')).toBeTruthy()
  })

  it('points the saved-plans empty CTA at the Plan page', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    mockedFetchPlans.mockResolvedValue({ plans: [] } as never)
    const user = userEvent.setup()
    renderProfile('dara')

    await user.click(await screen.findByRole('tab', { name: /Saved Plans/i }))

    const cta = await screen.findByRole('link', {
      name: appEn.planPage.newPlan,
    })
    expect(cta.getAttribute('href')).toBe('/plan')
    expect(
      screen.queryByRole('link', { name: appEn.profile.explorePlaces }),
    ).toBeNull()
  })
})

describe('ProfilePage effect characterization (T12)', () => {
  it('keeps the Following state after the follow write updates the store', async () => {
    session.user = { id: 'u2', name: 'Other User' }
    mockedFetchUserProfile.mockResolvedValue({
      id: 'u3',
      name: 'Sophea',
      firstName: null,
      lastName: null,
      image: null,
      bio: null,
      location: null,
      followersCount: 0,
      followingCount: 3,
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    const user = userEvent.setup()
    renderProfile('sophea', { staleTime: 30_000 })

    await user.click(await screen.findByRole('button', { name: appEn.profile.follow }))
    await waitFor(() => expect(storedProfile()?.followers).toBe(1))

    expect(screen.getByRole('button', { name: appEn.profile.following })).toBeTruthy()
    expect(screen.queryByRole('button', { name: appEn.profile.follow })).toBeNull()
  })

  it('keeps the Saved tab selected after a profile store write', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    renderProfile('dara', { staleTime: 30_000 })

    const savedTab = await screen.findByRole('tab', { name: /Saved Plans/i })
    await user.click(savedTab)
    expect(await screen.findByText('Weekend in Phnom Penh')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'edit-bio' }))
    await waitFor(() => expect(storedProfile()?.bio).toBe('Edited bio'))

    expect(
      screen.getByRole('tab', { name: /Saved Plans/i }).getAttribute('aria-selected'),
    ).toBe('true')
    expect(screen.getByText('Weekend in Phnom Penh')).toBeTruthy()
  })

  it('logs a non-404 load failure exactly once', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockedFetchUserProfile.mockRejectedValueOnce(new Error('Network down'))
    renderProfile('sophea')

    expect(await screen.findByRole('heading', { name: appEn.notFound.title })).toBeTruthy()
    const loadFailures = () =>
      consoleError.mock.calls.filter(
        ([message]) => message === 'Could not load the profile',
      )
    expect(loadFailures()).toHaveLength(1)

    // A later store write for the same handle must not log the failure again.
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'edit-bio' }))
    await waitFor(() => expect(storedProfile()?.bio).toBe('Edited bio'))
    expect(loadFailures()).toHaveLength(1)
    consoleError.mockRestore()
  })

  it('keeps the seeded joined date when the server has no createdAt, across a language toggle', async () => {
    mockedFetchUserProfile.mockResolvedValue({
      id: 'u2',
      name: 'Sophea',
      handle: 'sophea',
      firstName: null,
      lastName: null,
      image: null,
      bio: null,
      location: null,
      createdAt: null,
    } as never)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    })
    const seeded = {
      handle: 'sophea',
      sourceHandle: 'sophea',
      name: 'Seeded Sophea',
      bio: '',
      bioKm: '',
      location: '',
      locationKm: '',
      joined: 'Seeded 2020',
      followers: 0,
      following: 0,
    }
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <ProfileProvider initialProfiles={[seeded]}>
            <ProfilePage handle="sophea" />
            <StoreProbe handle="sophea" />
          </ProfileProvider>
        </LanguageProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => expect(storedProfile()?.name).toBe('Sophea'))
    expect(storedProfile().joined).toBe('Seeded 2020')

    await user.click(screen.getByRole('button', { name: 'toggle-language' }))
    await screen.findByRole('heading', { name: 'Sophea' })
    expect(storedProfile().joined).toBe('Seeded 2020')
  })
})
