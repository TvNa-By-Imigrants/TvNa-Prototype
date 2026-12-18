import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { FeedShell } from '@/components/page/feed/feed-shell'
import { CommentDraftHandover, resetCommentDrafts } from '@/features/feed'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { ApiRequestError } from '@/lib/api'
import { openAuthDialog } from '@/lib/auth-dialog'
import { createComment, fetchComments } from '@/lib/comments-api'
import { fetchNotifications } from '@/lib/notifications-api'
import { fetchFollowingPosts, fetchPosts } from '@/lib/posts-api'

/**
 * T2 Task 0 — characterization tests.
 *
 * These tests capture how the feed data layer behaves *before* the T2
 * extraction into `features/feed/`. They must pass against the current
 * implementation unchanged, and pin the behavior the refactor must preserve.
 */

const permissionsState = vi.hoisted(() => ({ user: null as { id: string } | null }))

vi.mock('@/lib/permissions', () => ({
  useOptionalPermissions: () =>
    permissionsState.user ? { user: permissionsState.user } : null,
}))

vi.mock('@/lib/posts-api', () => ({
  fetchPosts: vi.fn(),
  fetchFollowingPosts: vi.fn(),
  togglePostLike: vi.fn(),
}))

vi.mock('@/lib/comments-api', () => ({
  fetchComments: vi.fn(),
  createComment: vi.fn(),
}))

vi.mock('@/lib/notifications-api', () => ({
  fetchNotifications: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('@/lib/auth-dialog', () => ({
  openAuthDialog: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

import { toast } from 'sonner'

const mockedFetchPosts = vi.mocked(fetchPosts)
const mockedFetchFollowingPosts = vi.mocked(fetchFollowingPosts)
const mockedFetchComments = vi.mocked(fetchComments)
const mockedCreateComment = vi.mocked(createComment)
const mockedFetchNotifications = vi.mocked(fetchNotifications)
const mockedToastSuccess = vi.mocked(toast.success)
const mockedToastError = vi.mocked(toast.error)
const mockedOpenAuthDialog = vi.mocked(openAuthDialog)

const postA = {
  id: 'post-a',
  userId: 'user-a',
  title: 'Post A title',
  description: 'Morning walk along the river',
  image: '',
  photos: [],
  location: null,
  locationUrl: null,
  tags: [],
  stats: { likes: 1, comments: 0, views: 2, shares: 0 },
  author: {
    id: 'user-a',
    name: 'Dara',
    handle: '@dara',
    avatar: 'https://example.com/dara.webp',
    verified: true,
  },
  liked: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const postB = {
  ...postA,
  id: 'post-b',
  userId: 'user-b',
  title: 'Post B title',
  description: 'Evening hotpot in Toul Kork',
  stats: { likes: 3, comments: 1, views: 5, shares: 0 },
}

function pageOf(posts: typeof postA[], overrides: Partial<{ page: number; totalPages: number }> = {}) {
  return {
    items: posts,
    posts,
    total: posts.length,
    page: overrides.page ?? 1,
    limit: 10,
    totalPages: overrides.totalPages ?? 1,
  }
}

const commentFixture = {
  id: 'comment-1',
  postId: 'post-a',
  text: 'First comment text',
  author: { id: 'user-b', name: 'Sophea', avatar: null },
  createdAt: '2026-01-01T01:00:00.000Z',
}

const notificationFixture = {
  id: 'notif-1',
  kind: 'like' as const,
  actor: {
    id: 'user-b',
    name: 'Sophea',
    handle: '@sophea',
    avatar: 'https://example.com/sophea.webp',
  },
  postId: 'post-a',
  excerpt: null,
  read: false,
  createdAt: '2026-01-01T01:00:00.000Z',
}

const followingPost = {
  ...postA,
  id: 'following-post-1',
  title: 'Following Post',
  description: 'News from a followed account',
}

function renderFeed() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  const utils = render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <FeedShell />
      </LanguageProvider>
    </QueryClientProvider>,
  )
  return { queryClient, ...utils }
}

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  vi.clearAllMocks()
  permissionsState.user = null
  mockedFetchPosts.mockResolvedValue(pageOf([postA]))
  mockedFetchComments.mockResolvedValue([commentFixture])
  mockedCreateComment.mockResolvedValue(commentFixture)
  mockedFetchNotifications.mockResolvedValue([])
  mockedFetchFollowingPosts.mockResolvedValue(pageOf([]))
})

beforeAll(() => {
  // jsdom does not implement scrollIntoView, used by the comments dialog.
  Element.prototype.scrollIntoView = vi.fn()
})

beforeEach(() => resetCommentDrafts())

describe('Feed characterization (T2 Task 0)', () => {
  it('stops fetching when the last page is reached and does not render the scroll sentinel', async () => {
    mockedFetchPosts.mockResolvedValueOnce(pageOf([postA], { totalPages: 1 }))

    renderFeed()

    expect(await screen.findByText('Post A title')).toBeTruthy()
    expect(mockedFetchPosts).toHaveBeenCalledTimes(1)
    expect(mockedFetchPosts).toHaveBeenCalledWith({ page: 1, limit: 10 })
    expect(screen.queryByTestId('feed-sentinel')).toBeNull()
  })

  it('opens a post and fetches its comments', async () => {
    const user = userEvent.setup()

    renderFeed()
    await screen.findByText('Post A title')

    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))

    await waitFor(() => expect(mockedFetchComments).toHaveBeenCalledWith('post-a'))
    expect(await screen.findByText('First comment text')).toBeTruthy()
  })

  it('submitting a comment shows feedback and invalidates the comments and community keys', async () => {
    permissionsState.user = { id: 'user-1' }
    const user = userEvent.setup()

    const { queryClient } = renderFeed()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    await screen.findByText('Post A title')
    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))
    await screen.findByText('First comment text')

    await user.type(screen.getByLabelText(appEn.feed.commentPlaceholder), 'Nice!')
    await user.click(screen.getByRole('button', { name: appEn.feed.submitComment }))

    await waitFor(() => expect(mockedCreateComment).toHaveBeenCalledWith('post-a', 'Nice!'))
    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalledWith(appEn.feed.commentPosted))

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['post-comments', 'post-a'] })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['community-posts'] })
  })

  it('failed comment submission shows error feedback without invalidating', async () => {
    permissionsState.user = { id: 'user-1' }
    const user = userEvent.setup()
    mockedCreateComment.mockRejectedValueOnce(new Error('Network Error'))

    const { queryClient } = renderFeed()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    await screen.findByText('Post A title')
    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))
    await screen.findByText('First comment text')

    await user.type(screen.getByLabelText(appEn.feed.commentPlaceholder), 'Nice!')
    await user.click(screen.getByRole('button', { name: appEn.feed.submitComment }))

    await waitFor(() => expect(mockedToastError).toHaveBeenCalledWith(appEn.feed.commentFailed))
    expect(mockedToastError).not.toHaveBeenCalledWith(appEn.feed.likeFailed)
    expect(invalidateSpy).not.toHaveBeenCalled()
  })

  it('401 comment submission opens the auth dialog', async () => {
    permissionsState.user = { id: 'user-1' }
    const user = userEvent.setup()
    mockedCreateComment.mockRejectedValueOnce(
      new ApiRequestError('Unauthorized', 'UNAUTHORIZED', 401),
    )

    renderFeed()

    await screen.findByText('Post A title')
    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))
    await screen.findByText('First comment text')

    await user.type(screen.getByLabelText(appEn.feed.commentPlaceholder), 'Nice!')
    await user.click(screen.getByRole('button', { name: appEn.feed.submitComment }))

    await waitFor(() => expect(mockedOpenAuthDialog).toHaveBeenCalledWith('login'))
  })

  it('signed-in feed fetches notifications and following posts and renders them', async () => {
    permissionsState.user = { id: 'user-1' }
    mockedFetchNotifications.mockResolvedValue([notificationFixture])
    mockedFetchFollowingPosts.mockResolvedValue(pageOf([followingPost]))

    renderFeed()

    await waitFor(() => expect(mockedFetchNotifications).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(mockedFetchFollowingPosts).toHaveBeenCalledWith({ page: 1, limit: 20 }),
    )

    expect(await screen.findByText('Sophea liked your post.')).toBeTruthy()
    expect(await screen.findByText('Shared: Following Post')).toBeTruthy()
  })

  it('signed-out feed makes no personal requests', async () => {
    renderFeed()

    expect(await screen.findByText('Post A title')).toBeTruthy()
    expect(mockedFetchNotifications).not.toHaveBeenCalled()
    expect(mockedFetchFollowingPosts).not.toHaveBeenCalled()
  })

  it('D13 characterization: records which comments key is invalidated when the active post changes mid-flight', async () => {
    permissionsState.user = { id: 'user-1' }
    const user = userEvent.setup()
    mockedFetchPosts.mockResolvedValue(pageOf([postA, postB], { totalPages: 1 }))

    const { queryClient } = renderFeed()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    let resolveComment!: (value: typeof commentFixture) => void
    mockedCreateComment.mockImplementation(
      () => new Promise((resolve) => { resolveComment = resolve }),
    )

    await screen.findByText('Post A title')
    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))
    await screen.findByText('First comment text')

    await user.type(screen.getByLabelText(appEn.feed.commentPlaceholder), 'Nice!')
    await user.click(screen.getByRole('button', { name: appEn.feed.submitComment }))
    await waitFor(() => expect(mockedCreateComment).toHaveBeenCalledWith('post-a', 'Nice!'))

    // Switch the active post while the comment request is still in flight.
    // The open dialog hides background content from the a11y tree, so query
    // with hidden: true.
    await user.click(
      screen.getByRole('button', {
        name: `${appEn.feed.postDetails}: Post B title`,
        hidden: true,
      }),
    )
    await waitFor(() => expect(mockedFetchComments).toHaveBeenCalledWith('post-b'))

    await act(async () => {
      resolveComment(commentFixture)
    })
    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalledWith(appEn.feed.commentPosted))

    const commentKeys = invalidateSpy.mock.calls
      .map((call) => call[0]?.queryKey)
      .filter((key) => Array.isArray(key) && key[0] === 'post-comments')

    // After extraction, the mutation invalidates the submitted post's key
    // (post-a), not the active post at completion time (post-b).
    expect(commentKeys).toEqual([['post-comments', 'post-a']])
  })

  it('a failed comment load reports once and keeps the empty list with the post comment count', async () => {
    const user = userEvent.setup()
    mockedFetchPosts.mockResolvedValue(pageOf([postB]))
    mockedFetchComments.mockRejectedValue(new Error('Network Error'))

    const { queryClient } = renderFeed()
    await screen.findByText('Post B title')

    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post B title` }))
    await waitFor(() =>
      expect(queryClient.getQueryState(['post-comments', 'post-b'])?.status).toBe('error'),
    )

    expect(screen.getByText(appEn.feed.noComments)).toBeTruthy()
    expect(
      screen.getByRole('heading', { name: `${appEn.feed.comments} (${postB.stats.comments})` }),
    ).toBeTruthy()
    await waitFor(() => expect(mockedToastError).toHaveBeenCalledTimes(1))
    expect(mockedToastError).toHaveBeenCalledWith(appEn.feed.commentsLoadFailed)
  })

  it('reopening a post after a failed comment load reports only the new failure', async () => {
    const user = userEvent.setup()
    mockedFetchComments.mockRejectedValue(new Error('Network Error'))

    renderFeed()
    await screen.findByText('Post A title')
    const openName = `${appEn.feed.postDetails}: Post A title`

    await user.click(screen.getByRole('button', { name: openName }))
    await waitFor(() => expect(mockedToastError).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('button', { name: appEn.feed.closeModal }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(mockedToastError).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: openName }))
    await waitFor(() => expect(mockedToastError).toHaveBeenCalledTimes(2))
    expect(mockedFetchComments).toHaveBeenCalledTimes(2)
    expect(mockedToastError).toHaveBeenLastCalledWith(appEn.feed.commentsLoadFailed)
  })

  it('a successful comment load reports no error', async () => {
    const user = userEvent.setup()

    renderFeed()
    await screen.findByText('Post A title')
    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))

    expect(await screen.findByText('First comment text')).toBeTruthy()
    expect(mockedToastError).not.toHaveBeenCalled()
  })

  async function loadThenFailRefetch(user: ReturnType<typeof userEvent.setup>) {
    const { queryClient } = renderFeed()
    await screen.findByText('Post A title')
    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))
    await screen.findByText('First comment text')

    mockedFetchComments.mockRejectedValueOnce(new Error('Network Error'))
    await act(() => queryClient.refetchQueries({ queryKey: ['post-comments', 'post-a'] }))
    await waitFor(() => expect(mockedToastError).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('button', { name: appEn.feed.closeModal }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    return queryClient
  }

  async function reopenAndSettle(
    user: ReturnType<typeof userEvent.setup>,
    queryClient: QueryClient,
  ) {
    await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))
    await waitFor(() => expect(mockedFetchComments).toHaveBeenCalledTimes(3))
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
  }

  it('reopening with cached comments does not repeat a reported failure when the refetch succeeds', async () => {
    const user = userEvent.setup()
    const queryClient = await loadThenFailRefetch(user)

    await reopenAndSettle(user, queryClient)

    expect(mockedToastError).toHaveBeenCalledTimes(1)
  })

  it('reopening with cached comments reports only the new failure when the refetch fails', async () => {
    const user = userEvent.setup()
    const queryClient = await loadThenFailRefetch(user)

    mockedFetchComments.mockRejectedValueOnce(new Error('Network Error'))
    await reopenAndSettle(user, queryClient)

    await waitFor(() => expect(mockedToastError).toHaveBeenCalledTimes(2))
  })

  it('does not report a failure that settled after close when reopening refetches successfully', async () => {
    const user = userEvent.setup()
    const { queryClient } = renderFeed()
    await screen.findByText('Post A title')
    const openName = `${appEn.feed.postDetails}: Post A title`
    await user.click(screen.getByRole('button', { name: openName }))
    await screen.findByText('First comment text')

    let rejectRefetch!: (reason: Error) => void
    mockedFetchComments.mockImplementationOnce(
      () => new Promise((_resolve, reject) => { rejectRefetch = reject }),
    )
    act(() => {
      void queryClient.refetchQueries({ queryKey: ['post-comments', 'post-a'] })
    })
    await user.click(screen.getByRole('button', { name: appEn.feed.closeModal }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await act(async () => rejectRefetch(new Error('Network Error')))
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))

    await reopenAndSettle(user, queryClient)

    expect(mockedToastError).not.toHaveBeenCalled()
  })

  it('reopening while offline does not repeat a reported failure for the cached error', async () => {
    const user = userEvent.setup()
    const queryClient = await loadThenFailRefetch(user)

    // Offline, the refetch on reopen is paused and the cached error remains.
    onlineManager.setOnline(false)
    try {
      await user.click(screen.getByRole('button', { name: `${appEn.feed.postDetails}: Post A title` }))
      await screen.findByText('First comment text')
      await waitFor(() =>
        expect(queryClient.getQueryState(['post-comments', 'post-a'])?.fetchStatus).toBe('paused'),
      )

      expect(mockedToastError).toHaveBeenCalledTimes(1)
    } finally {
      onlineManager.setOnline(true)
    }
  })
})

describe('FeedShell comment draft (T19)', () => {
  const openName = (title: string) => `${appEn.feed.postDetails}: ${title}`
  const input = () => screen.getByLabelText<HTMLInputElement>(appEn.feed.commentPlaceholder)
  const send = () => screen.getByRole<HTMLButtonElement>('button', { name: appEn.feed.submitComment })

  async function openPost(user: ReturnType<typeof userEvent.setup>, title: string) {
    // hidden: true also reaches the card behind an open dialog.
    await user.click(await screen.findByRole('button', { name: openName(title), hidden: true }))
  }

  async function closeDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: appEn.feed.closeModal }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }

  it('clears the input after a successful comment', async () => {
    permissionsState.user = { id: 'user-1' }
    const user = userEvent.setup()
    renderFeed()
    await openPost(user, 'Post A title')

    await user.type(input(), 'Nice!')
    await user.click(send())

    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalled())
    expect(input().value).toBe('')
  })

  it('keeps the input on a signed-out submit', async () => {
    const user = userEvent.setup()
    renderFeed()
    await openPost(user, 'Post A title')

    await user.type(input(), 'Nice!')
    await user.click(send())

    expect(mockedOpenAuthDialog).toHaveBeenCalledWith('login')
    expect(mockedCreateComment).not.toHaveBeenCalled()
    expect(input().value).toBe('Nice!')
  })

  it.each([
    ['a network error', new Error('Network Error')],
    ['a 401', new ApiRequestError('Unauthorized', 'UNAUTHORIZED', 401)],
  ])('keeps the input when posting fails with %s', async (_label, error) => {
    permissionsState.user = { id: 'user-1' }
    mockedCreateComment.mockRejectedValueOnce(error)
    const user = userEvent.setup()
    renderFeed()
    await openPost(user, 'Post A title')

    await user.type(input(), 'Nice!')
    await user.click(send())

    await waitFor(() => expect(send().disabled).toBe(false))
    expect(input().value).toBe('Nice!')
    expect(mockedToastError.mock.calls.length + mockedOpenAuthDialog.mock.calls.length).toBe(1)
  })

  it('keeps each unsent draft with its own post', async () => {
    mockedFetchPosts.mockResolvedValue(pageOf([postA, postB]))
    const user = userEvent.setup()
    renderFeed()
    await openPost(user, 'Post A title')
    await user.type(input(), 'For A')
    await closeDialog(user)

    await openPost(user, 'Post B title')
    expect(input().value).toBe('')

    await closeDialog(user)
    await openPost(user, 'Post A title')
    expect(input().value).toBe('For A')
  })

  function deferComment() {
    const request = {} as {
      resolve: (value: typeof commentFixture) => void
      reject: (reason: Error) => void
    }
    mockedCreateComment.mockImplementationOnce(
      () => new Promise((resolve, reject) => Object.assign(request, { resolve, reject })),
    )
    return request
  }

  async function submitPending(user: ReturnType<typeof userEvent.setup>) {
    permissionsState.user = { id: 'user-1' }
    mockedFetchPosts.mockResolvedValue(pageOf([postA, postB]))
    const request = deferComment()
    renderFeed()
    await openPost(user, 'Post A title')
    await user.type(input(), 'For A')
    await user.click(send())
    await waitFor(() => expect(mockedCreateComment).toHaveBeenCalledTimes(1))
    return request
  }

  it('disables Send while pending and ignores a repeat submit', async () => {
    const user = userEvent.setup()
    const request = await submitPending(user)

    expect(send().disabled).toBe(true)
    expect(input().disabled).toBe(false)
    fireEvent.submit(input().closest('form')!)
    expect(mockedCreateComment).toHaveBeenCalledTimes(1)

    await act(async () => request.resolve(commentFixture))
    await waitFor(() => expect(input().value).toBe(''))
  })

  it('posts once when the form is submitted twice before re-rendering', async () => {
    permissionsState.user = { id: 'user-1' }
    deferComment()
    const user = userEvent.setup()
    renderFeed()
    await openPost(user, 'Post A title')
    await user.type(input(), 'Nice!')
    const form = input().closest('form')!

    act(() => {
      fireEvent.submit(form)
      fireEvent.submit(form)
    })

    await waitFor(() => expect(mockedCreateComment).toHaveBeenCalled())
    expect(mockedCreateComment).toHaveBeenCalledTimes(1)
  })

  it('keeps text typed while the request is pending', async () => {
    const user = userEvent.setup()
    const request = await submitPending(user)
    await user.type(input(), ' and more')

    await act(async () => request.resolve(commentFixture))

    await waitFor(() => expect(send().disabled).toBe(false))
    expect(input().value).toBe('For A and more')
  })

  it("clears only the submitted post's draft after switching posts", async () => {
    const user = userEvent.setup()
    const request = await submitPending(user)
    await closeDialog(user)
    await openPost(user, 'Post B title')
    await user.type(input(), 'For A')
    // Post B is not blocked by post A's request.
    expect(send().disabled).toBe(false)

    await act(async () => request.resolve(commentFixture))
    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalled())
    expect(input().value).toBe('For A')

    await closeDialog(user)
    await openPost(user, 'Post A title')
    expect(input().value).toBe('')
  })

  it('keeps the draft when the request fails after the dialog was closed', async () => {
    const user = userEvent.setup()
    const request = await submitPending(user)
    await closeDialog(user)

    await act(async () => request.reject(new Error('Network Error')))
    await waitFor(() => expect(mockedToastError).toHaveBeenCalledWith(appEn.feed.commentFailed))

    await openPost(user, 'Post A title')
    expect(input().value).toBe('For A')
    expect(send().disabled).toBe(false)
  })
})

describe('FeedShell comment draft ownership (T19)', () => {
  const openName = `${appEn.feed.postDetails}: Post A title`
  const input = () => screen.getByLabelText<HTMLInputElement>(appEn.feed.commentPlaceholder)
  const send = () => screen.getByRole<HTMLButtonElement>('button', { name: appEn.feed.submitComment })

  function renderAs(userId: string | null) {
    permissionsState.user = userId ? { id: userId } : null
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const tree = () => (
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <CommentDraftHandover />
          <FeedShell />
        </LanguageProvider>
      </QueryClientProvider>
    )
    const { rerender } = render(tree())
    // The same mounted FeedShell sees the new session.
    return (next: string | null) => {
      permissionsState.user = next ? { id: next } : null
      rerender(tree())
    }
  }

  async function openPost(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: openName }))
  }

  async function closeDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: appEn.feed.closeModal }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }

  async function draftAfter(
    user: ReturnType<typeof userEvent.setup>,
    switchTo: (next: string | null) => void,
    ...sessions: (string | null)[]
  ) {
    await closeDialog(user)
    for (const session of sessions) act(() => switchTo(session))
    await openPost(user)
    return input().value
  }

  it("never shows one user's draft to another", async () => {
    const user = userEvent.setup()
    const switchTo = renderAs('user-a')
    await openPost(user)
    await user.type(input(), 'From A')

    expect(await draftAfter(user, switchTo, null)).toBe('')
    expect(await draftAfter(user, switchTo, 'user-b')).toBe('')
  })

  it('keeps text typed while signed out after signing in', async () => {
    const user = userEvent.setup()
    const switchTo = renderAs(null)
    await openPost(user)
    await user.type(input(), 'Typed signed out')

    expect(await draftAfter(user, switchTo, 'user-a')).toBe('Typed signed out')
    // Once adopted it belongs to that user only.
    expect(await draftAfter(user, switchTo, null)).toBe('')
    expect(await draftAfter(user, switchTo, 'user-b')).toBe('')
  })

  it("restores a user's draft after the session ends and they sign in again", async () => {
    const user = userEvent.setup()
    const switchTo = renderAs('user-a')
    await openPost(user)
    await user.type(input(), 'From A')

    expect(await draftAfter(user, switchTo, null, 'user-a')).toBe('From A')
  })

  it("keeps one user's pending request and late result away from another's draft", async () => {
    let resolveComment!: (value: typeof commentFixture) => void
    mockedCreateComment.mockImplementationOnce(
      () => new Promise((resolve) => { resolveComment = resolve }),
    )
    const user = userEvent.setup()
    const switchTo = renderAs('user-a')
    await openPost(user)
    await user.type(input(), 'Same words')
    await user.click(send())
    await waitFor(() => expect(mockedCreateComment).toHaveBeenCalled())

    expect(await draftAfter(user, switchTo, 'user-b')).toBe('')
    await user.type(input(), 'Same words')
    expect(send().disabled).toBe(false)

    await act(async () => resolveComment(commentFixture))
    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalled())
    expect(input().value).toBe('Same words')

    expect(await draftAfter(user, switchTo, 'user-a')).toBe('')
  })
})

describe('FeedShell layout characterization (D3)', () => {
  it('hides the tab bar when scrolling down and shows it again when scrolling up', async () => {
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0)
      return 0
    })
    try {
      renderFeed()
      const bar = screen.getByRole('tablist').closest('.sticky') as HTMLElement
      const scrollTo = (y: number) => {
        Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
        act(() => {
          window.dispatchEvent(new Event('scroll'))
        })
      }

      expect(bar.className).not.toContain('-translate-y-full')
      scrollTo(200)
      expect(bar.className).toContain('-translate-y-full')
      scrollTo(100)
      expect(bar.className).not.toContain('-translate-y-full')
    } finally {
      Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
      vi.unstubAllGlobals()
    }
  })

  it('opens the notifications tab from the sidebar and the comments from a notification', async () => {
    const user = userEvent.setup()
    permissionsState.user = { id: 'user-1' }
    mockedFetchNotifications.mockResolvedValue(
      [1, 2, 3, 4].map((n) => ({ ...notificationFixture, id: `notif-${n}` })),
    )
    renderFeed()

    await user.click(await screen.findByRole('button', { name: appEn.feed.seeAll }))
    expect(
      screen.getByRole('tab', { name: appEn.feed.notificationsTitle }).getAttribute('aria-selected'),
    ).toBe('true')
    expect(screen.getAllByText('Sophea liked your post.')).toHaveLength(4)

    await user.click(screen.getAllByText('Sophea liked your post.')[0]!)
    expect(await screen.findByText('First comment text')).toBeTruthy()
    expect(mockedFetchComments).toHaveBeenCalledWith('post-a')
  })
})
