import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'

import { AppShell } from '@/components/shell/app-shell'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { PermissionsProvider, usePermissions } from '@/lib/permissions'
import { ProfileProvider } from '@/lib/profile-context'

const location = vi.hoisted(() => ({ pathname: '/', search: {} }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: ReactNode }) => <a>{children}</a>,
  useLocation: () => location,
  useNavigate: () => vi.fn(),
  useRouter: () => ({ state: { location }, history: { replace: vi.fn() } }),
  useRouterState: (opts?: { select?: (state: unknown) => unknown }) =>
    opts?.select ? opts.select({ matches: [], location }) : {},
}))

const me = { id: 'u1', name: 'Sok', email: 'sok@b.test', role: 'user', permissions: [] }

function reply(status: number, body?: unknown) {
  return {
    ok: status < 400,
    status,
    text: async () => (body ? JSON.stringify(body) : ''),
  }
}

/** Signed in until `down` is set; then every request fails as given. */
let down: null | (() => Promise<unknown>)
let pendingMe: ((value: unknown) => void) | null
let holdMe: boolean
let refresh: () => Promise<void>

function SessionProbe() {
  const value = usePermissions()
  refresh = value.refresh
  return <output data-testid="session">{value.user?.id ?? 'none'}</output>
}

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  down = null
  pendingMe = null
  holdMe = false
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (holdMe && url.endsWith('/api/me')) {
        holdMe = false
        return new Promise((resolve) => { pendingMe = resolve })
      }
      if (down) return down()
      return Promise.resolve(
        url.endsWith('/api/me') ? reply(200, { user: me }) : reply(204),
      )
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function renderSignedIn() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider>
        <PermissionsProvider>
          <ProfileProvider>
            <AppShell>
              <SessionProbe />
            </AppShell>
          </ProfileProvider>
        </PermissionsProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.getByTestId('session').textContent).toBe('u1'))
}

async function signOutFromHeader() {
  const user = userEvent.setup()
  await user.click(screen.getAllByRole('button', { name: /Sok/ })[0]!)
  await user.click(await screen.findByRole('menuitem', { name: appEn.auth.signOut }))
  await user.click(await screen.findByRole('button', { name: appEn.auth.logoutConfirm }))
}

async function expectSignedOut() {
  await waitFor(() => expect(screen.getByTestId('session').textContent).toBe('none'))
  expect(screen.queryByRole('button', { name: /Sok/ })).toBeNull()
}

describe('AppShell sign-out (D50)', () => {
  it.each([
    ['/api/me answers 503', () => Promise.resolve(reply(503))],
    ['the network is down', () => Promise.reject(new TypeError('offline'))],
  ])('reads as signed out after logout when %s', async (_, failure) => {
    await renderSignedIn()
    // Logout succeeds; only the session re-read fails.
    vi.mocked(fetch).mockImplementation(((url: string) =>
      url.endsWith('/api/me') ? failure() : Promise.resolve(reply(204))) as typeof fetch)

    await signOutFromHeader()

    await expectSignedOut()
  })

  it('reads as signed out when logout itself fails', async () => {
    await renderSignedIn()
    down = () => Promise.reject(new TypeError('offline'))

    await signOutFromHeader()

    await expectSignedOut()
  })

  it('ignores an /api/me answer that was in flight at sign-out', async () => {
    await renderSignedIn()
    holdMe = true
    let inFlight!: Promise<void>
    act(() => {
      inFlight = refresh()
    })
    down = () => Promise.resolve(reply(503))

    await signOutFromHeader()
    await expectSignedOut()
    await act(async () => {
      pendingMe!(reply(200, { user: me }))
      await inFlight
    })

    expect(screen.getByTestId('session').textContent).toBe('none')
  })
})
