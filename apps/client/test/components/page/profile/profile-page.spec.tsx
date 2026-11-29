import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ProfilePage } from '@/components/page/profile'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { ProfileProvider } from '@/lib/profile-context'

const navigate = vi.fn()
const mockOpenAuthDialog = vi.fn()
const session = vi.hoisted(() => ({ user: null as unknown }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: ReactNode }) => <a>{children}</a>,
  useNavigate: () => navigate,
  useRouterState: ({ select }: { select?: (state: unknown) => unknown }) =>
    select ? select({ location: { pathname: '/profile' } }) : { location: { pathname: '/profile' } },
}))

vi.mock('@/lib/auth-dialog', () => ({
  openAuthDialog: (...args: unknown[]) => mockOpenAuthDialog(...args),
}))

vi.mock('@/lib/permissions', () => ({
  usePermissions: () => ({
    user: session.user,
    permissions: [],
    isLoading: false,
    has: () => false,
    refresh: vi.fn(),
  }),
}))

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
})

describe('ProfilePage', () => {
  it('shows the owner CTA, derived posts, and a Saved Plans tab', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    renderProfile('dara')

    expect(screen.getByRole('button', { name: appEn.profile.editProfile })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Saved Plans/i })).toBeTruthy()
    expect(screen.getByText('klengofvitage - Russian Market Thrift')).toBeTruthy()
    expect(screen.getByText('Kaixin Hotpot with the Squad')).toBeTruthy()

    await user.click(screen.getByRole('tab', { name: /Saved Plans/i }))
    expect(screen.getByText(appEn.profile.privateNote)).toBeTruthy()
    expect(screen.getByText('Weekend in Phnom Penh')).toBeTruthy()
  })

  it('hides Saved Plans for a visitor and prompts login when clicking Follow', async () => {
    const user = userEvent.setup()
    renderProfile('sophea')

    expect(screen.queryByRole('tab', { name: /Saved Plans/i })).toBeNull()
    expect(screen.getByRole('button', { name: appEn.profile.follow })).toBeTruthy()
    expect(screen.getByRole('button', { name: appEn.profile.back })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: appEn.profile.follow }))
    expect(mockOpenAuthDialog).toHaveBeenCalledWith('login')
    expect(screen.queryByRole('button', { name: appEn.profile.following })).toBeNull()

    await user.click(screen.getByRole('button', { name: appEn.profile.back }))
    expect(navigate).toHaveBeenCalledWith({ to: '/' })
  })

  it('allows authenticated visitor to toggle Follow', async () => {
    session.user = { id: 'u2', name: 'Other User' }
    const user = userEvent.setup()
    renderProfile('sophea')

    await user.click(screen.getByRole('button', { name: appEn.profile.follow }))
    expect(mockOpenAuthDialog).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: appEn.profile.following })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: appEn.profile.following }))
    expect(screen.getByRole('button', { name: appEn.profile.follow })).toBeTruthy()
  })

  it('does not leak saved plans when switching to a public profile', async () => {
    session.user = { id: 'u1', name: 'Dara' }
    const user = userEvent.setup()
    const view = renderProfile('dara')

    await user.click(screen.getByRole('tab', { name: /Saved Plans/i }))
    expect(screen.getByText('Weekend in Phnom Penh')).toBeTruthy()

    // Same route, new handle: the component instance is preserved, so local
    // state would leak without the reset/guard.
    view.rerender(
      <LanguageProvider>
        <ProfileProvider>
          <ProfilePage handle="sophea" />
        </ProfileProvider>
      </LanguageProvider>,
    )

    expect(screen.queryByText(appEn.profile.privateNote)).toBeNull()
    expect(screen.queryByText('Weekend in Phnom Penh')).toBeNull()
    expect(screen.queryByRole('tab', { name: /Saved Plans/i })).toBeNull()
  })
})
