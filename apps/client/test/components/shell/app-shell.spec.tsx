import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppShell } from '@/components/shell/app-shell'
import { LanguageProvider } from '@/i18n'
import { ProfileProvider, useProfileContext } from '@/lib/profile-context'
import { signIn, signOut } from '@/lib/auth'
import { openAuthDialog } from '@/lib/auth-dialog'
import { fetchUserProfile } from '@/lib/users-api'
import { appEn } from '@/i18n/app-en'

const navigate = vi.fn()
const refresh = vi.fn()
const historyReplace = vi.hoisted(() => vi.fn())
const currentLocation = vi.hoisted(() => ({
  pathname: '/',
  search: {} as Record<string, unknown>,
}))
const authOnly = vi.hoisted(() => ({ value: false }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) => (
    <a {...props}>{children}</a>
  ),
  useNavigate: () => navigate,
  useRouter: () => ({
    state: { location: currentLocation },
    history: { replace: historyReplace },
  }),
  useRouterState: (opts?: { select?: (s: unknown) => unknown }) =>
    opts?.select
      ? opts.select({
          matches: [
            { routeId: authOnly.value ? '/_authenticated/pokemon' : '/' },
          ],
          location: currentLocation,
        })
      : {},
}))

vi.mock('@/lib/auth', () => ({ signIn: vi.fn(), signOut: vi.fn() }))

vi.mock('@/lib/users-api', () => ({
  fetchUserProfile: vi.fn(),
}))

const mockedFetchUserProfile = vi.mocked(fetchUserProfile)

const session = vi.hoisted(() => ({
  user: { id: 'u1', name: 'Sok', email: 'sok@b.test' } as unknown,
}))

vi.mock('@/lib/permissions', () => ({
  usePermissions: () => ({
    user: session.user,
    permissions: [],
    isLoading: false,
    has: () => false,
    refresh,
  }),
}))

const mockedSignOut = vi.mocked(signOut)
const mockedSignIn = vi.mocked(signIn)

function OwnerProfileProbe() {
  const { getOwnerProfile, updateProfile } = useProfileContext()
  const profile = getOwnerProfile()

  return (
    <>
      <button onClick={() => updateProfile('dara', { handle: 'dara_dev' })}>
        Rename owner
      </button>
      <output data-testid="owner-profile">
        {JSON.stringify(profile)}
      </output>
    </>
  )
}

function renderShell(probe = false) {
  return render(
    <LanguageProvider>
      <ProfileProvider>
        <AppShell>
          <p>page content</p>
        </AppShell>
        {probe ? <OwnerProfileProbe /> : null}
      </ProfileProvider>
    </LanguageProvider>,
  )
}

/** Open the logout dialog from the signed-in header, then confirm. */
async function confirmSignOut(user: ReturnType<typeof userEvent.setup>) {
  // The header button opens an account menu; sign-out is an item in it.
  // The header mounts twice (mobile + desktop rows).
  await user.click(screen.getAllByRole('button', { name: /Sok/ })[0])
  await user.click(await screen.findByRole('menuitem', { name: appEn.auth.signOut }))
  await user.click(
    await screen.findByRole('button', { name: appEn.auth.logoutConfirm }),
  )
}

describe('AppShell auth dialogs', () => {
  beforeEach(() => {
    localStorage.setItem('tvna-language', 'en')
    navigate.mockReset()
    refresh.mockReset().mockResolvedValue(undefined)
    mockedSignOut.mockReset().mockResolvedValue(undefined)
    mockedSignIn.mockReset().mockResolvedValue({ ok: true })
    mockedFetchUserProfile.mockReset().mockResolvedValue({
      id: 'u1',
      name: 'Sok',
      firstName: null,
      lastName: null,
      image: 'https://cdn.example.test/avatar.png',
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    historyReplace.mockReset()
    currentLocation.pathname = '/'
    currentLocation.search = {}
    authOnly.value = false
  })

  it('opens the dialog from a request without navigating', async () => {
    renderShell()

    openAuthDialog('register')

    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain('Create your account')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('hydrates the shared profile and avatar from the signed-in user API', async () => {
    const view = renderShell()

    await waitFor(() =>
      expect(mockedFetchUserProfile).toHaveBeenCalledWith('u1'),
    )
    await waitFor(() =>
      expect(
        view.container.querySelector(
          'img[src="https://cdn.example.test/avatar.png"]',
        ),
      ).not.toBeNull(),
    )
  })

  it('hydrates the owner using their current handle after a rename', async () => {
    renderShell(true)

    await waitFor(() =>
      expect(mockedFetchUserProfile).toHaveBeenCalledWith('u1'),
    )
    await waitFor(() =>
      expect(screen.getByTestId('owner-profile').textContent).toContain(
        '"name":"Sok"',
      ),
    )
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Rename owner' }))

    await waitFor(() =>
      expect(mockedFetchUserProfile).toHaveBeenCalledTimes(2),
    )
    await waitFor(() =>
      expect(screen.getByTestId('owner-profile').textContent).toContain(
        '"handle":"dara_dev"',
      ),
    )
    expect(screen.getByTestId('owner-profile').textContent).toContain(
      '"avatar":"https://cdn.example.test/avatar.png"',
    )
  })

  it('redirects to the public landing page after signing out', async () => {
    const user = userEvent.setup()
    renderShell()

    await confirmSignOut(user)

    await waitFor(() => expect(mockedSignOut).toHaveBeenCalled())
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(navigate).toHaveBeenCalledWith({ to: '/' })
  })

  it('returns to the requested internal URL after signing in', async () => {
    currentLocation.pathname = '/sign-in'
    currentLocation.search = { redirect: '/plan?draft=1' }
    const user = userEvent.setup()
    renderShell()

    openAuthDialog('login')
    await screen.findByRole('dialog')
    await user.type(screen.getByLabelText(/email/i), 'sok@example.com')
    await user.type(screen.getByLabelText(/^password/i), 'password123')
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => expect(historyReplace).toHaveBeenCalledWith('/plan?draft=1'))
  })
})
