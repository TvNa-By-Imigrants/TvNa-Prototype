import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

import { NotFoundPage } from '@/components/page/not-found'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children?: ReactNode; to?: string }) => <a href={to}>{children}</a>,
}))

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
})

describe('NotFoundPage', () => {
  it('renders 404 badge, title, description, and link to redirect home', () => {
    render(
      <LanguageProvider>
        <NotFoundPage />
      </LanguageProvider>,
    )

    expect(screen.getByText(appEn.notFound.badge)).toBeTruthy()
    expect(screen.getByText(appEn.notFound.title)).toBeTruthy()
    expect(screen.getByText(appEn.notFound.description)).toBeTruthy()

    const homeLink = screen.getByRole('link', { name: new RegExp(appEn.notFound.backHome, 'i') })
    expect(homeLink).toBeTruthy()
    expect(homeLink.getAttribute('href')).toBe('/')
  })
})
