import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { AppShell } from '@/components/shell/app-shell'
import { LanguageProvider } from '@/i18n'
import { ProfileProvider, useProfileContext } from '@/lib/profile-context'
import { signIn, signOut } from '@/lib/auth'
import { openAuthDialog } from '@/lib/auth-dialog'
import { fetchUserProfile, updateCurrentUserProfile } from '@/lib/users-api'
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
  ),  useNavigate: () => navigate,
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
  updateCurrentUserProfile: vi.fn(),
}))

const mockedFetchUserProfile = vi.mocked(fetchUserProfile)

const session = vi.hoisted(() => ({
  user: {
    id: 'u1',
    name: 'Sok',
    email: 'sok@b.test',
    image: 'https://cdn.example.test/avatar.png',
  } as unknown,
}))

/** Flipped by the create-post gate test to simulate a guest. */
const signedIn = vi.hoisted(() => ({ value: true }))

vi.mock('@/lib/permissions', () => ({
  usePermissions: () => ({
    user: signedIn.value ? session.user : null,
    permissions: [],
    isLoading: false,
    has: () => false,
    refresh,
  }),
}))

const mockedSignOut = vi.mocked(signOut)
const mockedSignIn = vi.mocked(signIn)

function OwnerProfileProbe() {
  const { getOwnerProfile, getProfile, updateProfile } = useProfileContext()
  const profile = getOwnerProfile()
  const daraProfile = getProfile('dara')

  return (
    <>
      <button
        onClick={() =>
          updateProfile(profile?.handle ?? 'u1', { handle: 'sok_dev' })
        }
      >
        Rename owner
      </button>
      <button
        onClick={() =>
          updateProfile('dara', {
            name: 'Dara',
            avatar: 'https://cdn.example.test/dara.png',
            owner: false,
          })
        }
      >
        Load dara
      </button>
      <output data-testid="owner-profile">
        {JSON.stringify(profile)}
      </output>
      <output data-testid="dara-profile">
        {JSON.stringify(daraProfile ?? null)}
      </output>
    </>
  )
}

function EntryProbe({ handles }: { handles: string[] }) {
  const { getProfile } = useProfileContext()
  return (
    <>
      {handles.map((handle) => (
        <output key={handle} data-testid={`entry-${handle}`}>
          {JSON.stringify(getProfile(handle) ?? null)}
        </output>
      ))}
    </>
  )
}

function entry(handle: string) {
  return JSON.parse(screen.getByTestId(`entry-${handle}`).textContent ?? 'null')
}

function shellTree(queryClient: QueryClient, probe: boolean, entries: string[]) {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <ProfileProvider>
          <AppShell>
            <p>page content</p>
          </AppShell>
          {probe ? <OwnerProfileProbe /> : null}
          {entries.length > 0 ? <EntryProbe handles={entries} /> : null}
        </ProfileProvider>
      </LanguageProvider>
    </QueryClientProvider>
  )
}

function renderShell(probe = false, entries: string[] = []) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = render(shellTree(queryClient, probe, entries))
  return {
    ...view,
    rerenderShell: () => view.rerender(shellTree(queryClient, probe, entries)),
  }
}

/** The header's Create post button, not the mobile bar's. */
function headerCreateButton() {
  const buttons = screen
    .getByRole('banner')
    .querySelectorAll<HTMLButtonElement>('button[class*="bg-primary"]')

  return buttons[buttons.length - 1]!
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
    session.user = {
      id: 'u1',
      name: 'Sok',
      email: 'sok@b.test',
      image: 'https://cdn.example.test/avatar.png',
    }
    navigate.mockReset()
    refresh.mockReset().mockResolvedValue(undefined)
    mockedSignOut.mockReset().mockResolvedValue(undefined)
    mockedSignIn.mockReset().mockResolvedValue({ ok: true })
    mockedFetchUserProfile.mockReset().mockRejectedValue(
      new Error('Profile request should not run from the app shell'),
    )
    historyReplace.mockReset()
    currentLocation.pathname = '/'
    currentLocation.search = {}
    authOnly.value = false
    signedIn.value = true
  })

  it('opens the dialog from a request without navigating', async () => {
    renderShell()

    openAuthDialog('register')

    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain('Create your account')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('seeds the shared profile and avatar from session data', async () => {
    const view = renderShell()

    expect(mockedFetchUserProfile).not.toHaveBeenCalled()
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
      expect(screen.getByTestId('owner-profile').textContent).toContain(
        '"name":"Sok"',
      ),
    )
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Rename owner' }))

    await waitFor(() =>
      expect(screen.getByTestId('owner-profile').textContent).toContain(
        '"handle":"sok_dev"',
      ),
    )
    expect(screen.getByTestId('owner-profile').textContent).toContain(
      '"avatar":"https://cdn.example.test/avatar.png"',
    )
  })

  it('does not overwrite dara profile with the signed-in user avatar', async () => {
    renderShell(true)

    await waitFor(() =>
      expect(screen.getByTestId('owner-profile').textContent).toContain(
        '"name":"Sok"',
      ),
    )
    expect(screen.getByTestId('dara-profile').textContent).toBe('null')

    await userEvent.setup().click(screen.getByRole('button', { name: 'Load dara' }))

    await waitFor(() =>
      expect(screen.getByTestId('dara-profile').textContent).toContain(
        '"name":"Dara"',
      ),
    )
    expect(screen.getByTestId('dara-profile').textContent).toContain(
      '"avatar":"https://cdn.example.test/dara.png"',
    )
    expect(screen.getByTestId('dara-profile').textContent).not.toContain(
      'https://cdn.example.test/avatar.png',
    )
  })

  it('clears owner on the owner entry when the session signs out', async () => {
    const view = renderShell(false, ['u1'])

    await waitFor(() => expect(entry('u1')?.owner).toBe(true))

    signedIn.value = false
    view.rerenderShell()

    await waitFor(() => expect(entry('u1')?.owner).toBe(false))
    expect(entry('u1').name).toBe('Sok')
  })

  it('moves owner to the new user on an in-place account switch', async () => {
    const view = renderShell(false, ['u1', 'u2'])

    await waitFor(() => expect(entry('u1')?.owner).toBe(true))
    expect(entry('u2')).toBeNull()

    session.user = { id: 'u2', name: 'Mey', email: 'mey@b.test', image: null }
    view.rerenderShell()

    await waitFor(() => expect(entry('u2')?.owner).toBe(true))
    expect(entry('u2').name).toBe('Mey')
    expect(entry('u1').owner).toBe(false)
  })

  it('redirects to the public landing page after signing out', async () => {
    const user = userEvent.setup()
    renderShell()

    await confirmSignOut(user)

    await waitFor(() => expect(mockedSignOut).toHaveBeenCalled())
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(navigate).toHaveBeenCalledWith({ to: '/' })
  })

  it('keeps Map out of both navs and puts the create button in the middle', () => {
    renderShell()

    const mobileBar = screen.getByRole('navigation', { name: 'Mobile' })
    const mobileLinks = Array.from(mobileBar.querySelectorAll('a')).map(
      (link) => link.getAttribute('to'),
    )
    expect(mobileLinks).toEqual(['/', '/place', '/plan', '/feed'])

    // Desktop must agree: Map is not a top-level destination anywhere.
    const desktopNav = screen.getByRole('navigation', { name: 'Primary' })
    const desktopLinks = Array.from(desktopNav.querySelectorAll('a')).map(
      (link) => link.getAttribute('to'),
    )
    expect(desktopLinks).toEqual(['/', '/place', '/plan', '/feed'])

    // The grid holds the four links plus the create button; the button is
    // third of five, so it is dead centre.
    const cells = Array.from(mobileBar.querySelectorAll('a, button'))
    expect(cells).toHaveLength(5)
    expect(cells.findIndex((cell) => cell.tagName === 'BUTTON')).toBe(2)
  })

  it('sends a signed-in user from the header button into the composer', async () => {
    const user = userEvent.setup()
    renderShell()

    await user.click(headerCreateButton())

    expect(
      await screen.findByPlaceholderText(appEn.createPost.bodyPlaceholder),
    ).toBeTruthy()
  })

  it('sends a signed-out user from the header button to the auth dialog', async () => {
    signedIn.value = false
    const user = userEvent.setup()
    renderShell()

    await user.click(headerCreateButton())

    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.queryByPlaceholderText(appEn.createPost.bodyPlaceholder)).toBeNull()
    signedIn.value = true
  })

  it('returns to the requested internal URL after signing in', async () => {    currentLocation.pathname = '/sign-in'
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
