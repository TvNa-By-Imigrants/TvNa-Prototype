import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SessionUser } from '@repo/contracts'

import { CreatePostDialog } from '@/components/page/create-post'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { fetchPlaces } from '@/lib/places-api'

const toastSuccess = vi.fn()
const toastError = vi.fn()

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}))

vi.mock('@/lib/places-api', () => ({ fetchPlaces: vi.fn() }))

const mockedFetchPlaces = vi.mocked(fetchPlaces)

const user = {
  id: 'u1',
  name: 'Sok Dara',
  email: 'sok@example.com',
  role: 'user',
  permissions: [],
} as unknown as SessionUser

const noop = () => {}

function renderDialog(onPublished = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <CreatePostDialog
          open
          onOpenChange={noop}
          user={user}
          onPublished={onPublished}
        />
      </LanguageProvider>
    </QueryClientProvider>,
  )
  return { onPublished }
}

/** jsdom has no createObjectURL. */
function stubObjectUrl() {
  const create = vi.fn((file: File) => `blob:${file.name}`)
  const revoke = vi.fn()
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))
  return { create, revoke }
}

function image(name: string, type = 'image/png') {
  return new File(['x'], name, { type })
}

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  toastSuccess.mockReset()
  toastError.mockReset()
  mockedFetchPlaces.mockReset().mockResolvedValue({
    items: [
      {
        id: 'p1',
        name: 'Tsutaya Bookstore',
        nameKm: 'ស៊ូតាយ៉ា',
        area: 'BKK1',
        province: 'Phnom Penh',
        category: 'cafe',
        categoryId: 'c1',
        image: '/a.webp',
        photos: [],
        is24Hours: false,
        isPartnered: false,
        tags: [],
      },
      {
        id: 'p2',
        name: 'Russian Market',
        nameKm: 'ផ្សារទូលទំពួង',
        area: 'TTP',
        province: 'Phnom Penh',
        category: 'visit',
        categoryId: 'c2',
        image: '/b.webp',
        photos: [],
        is24Hours: false,
        isPartnered: false,
        tags: [],
      },
    ],
    total: 2,
    page: 1,
    limit: 100,
    totalPages: 1,
  })
})

describe('CreatePostDialog', () => {
  it('keeps Post disabled until there is something to publish', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    const submit = screen.getByRole('button', { name: appEn.createPost.submit })
    expect((submit as HTMLButtonElement).disabled).toBe(true)

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Hello BKK1')
    expect((submit as HTMLButtonElement).disabled).toBe(false)
  })

  it('hides the counter until the caption nears the limit, then turns it red', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()
    const body = screen.getByLabelText(appEn.createPost.bodyLabel)

    await userEvent_.click(body)
    await userEvent_.paste('a'.repeat(300))
    expect(screen.queryByText(/\/500$/)).toBeNull()

    await userEvent_.paste('b'.repeat(80))
    expect(screen.getByText('380/500')).toBeTruthy()

    await userEvent_.paste('c'.repeat(130))
    const counter = screen.getByText('510/500')
    expect(counter.className).toContain('text-destructive')
  })

  it('counts in Khmer digits beside the Khmer limit', async () => {
    localStorage.setItem('tvna-language', 'km')
    const userEvent_ = userEvent.setup()
    renderDialog()

    const body = screen.getByLabelText('អត្ថបទបង្ហោះ')
    await userEvent_.click(body)
    await userEvent_.paste('a'.repeat(380))

    expect(screen.getByText('៣៨០/៥០០')).toBeTruthy()
  })

  it('disables Post past the limit and explains why', async () => {
    const userEvent_ = userEvent.setup()
    const { onPublished } = renderDialog()
    const body = screen.getByLabelText(appEn.createPost.bodyLabel)

    await userEvent_.click(body)
    await userEvent_.paste('a'.repeat(501))

    const submit = screen.getByRole('button', { name: appEn.createPost.submit })
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(appEn.createPost.errTooLong)).toBeTruthy()

    fireSubmit()
    expect(onPublished).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })

  it('says nothing to post yet, and Post stays disabled', async () => {
    const { onPublished } = renderDialog()

    fireSubmit()

    expect(onPublished).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
    expect(
      (screen.getByRole('button', { name: appEn.createPost.submit }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })

  it('rejects an unsupported file dropped on the body', async () => {
    stubObjectUrl()
    renderDialog()

    // Drag-drop bypasses the input's `accept`, so this is the path that
    // actually needs guarding.
    fireDrop(screen.getByLabelText(appEn.createPost.bodyLabel), [
      new File(['x'], 'clip.gif', { type: 'image/gif' }),
    ])

    await waitFor(() =>
      expect(screen.getByText(appEn.createPost.unsupported)).toBeTruthy(),
    )
    expect(document.querySelectorAll('img[src^="blob:"]')).toHaveLength(0)
  })

  it('previews a picked photo and can remove it', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    const input = screen.getByLabelText(appEn.createPost.photoInput)
    await userEvent_.upload(input, image('beach.png'))

    const preview = screen.getByAltText('').closest('div')!.querySelector('img')
    expect(preview?.getAttribute('src')).toBe('blob:beach.png')
    // A photo alone is enough to publish.
    expect(
      (screen.getByRole('button', { name: appEn.createPost.submit }) as HTMLButtonElement)
        .disabled,
    ).toBe(false)

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.removePhoto }))
    expect(document.querySelector('img[src="blob:beach.png"]')).toBeNull()
  })

  it('reports too many photos instead of silently dropping them', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    const input = screen.getByLabelText(appEn.createPost.photoInput)
    await userEvent_.upload(
      input,
      Array.from({ length: 5 }, (_, index) => image(`p${index}.png`)),
    )

    expect(screen.getByText(appEn.createPost.tooMany)).toBeTruthy()
    expect(document.querySelectorAll('img[src^="blob:"]')).toHaveLength(0)
  })

  it('publishes the caption, and resets the draft', async () => {
    const userEvent_ = userEvent.setup()
    const { onPublished } = renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), '  Evening walk  ')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(onPublished).toHaveBeenCalledTimes(1))
    expect(onPublished.mock.calls[0][0]).toMatchObject({
      body: 'Evening walk',
      location: null,
    })
    expect(toastSuccess).toHaveBeenCalledTimes(1)
  })

  it('tags a place from the location search without publishing on Enter', async () => {
    const userEvent_ = userEvent.setup()
    const { onPublished } = renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Matcha run')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.locationButton }))

    const search = screen.getByLabelText(appEn.createPost.locationSearch)
    await userEvent_.type(search, 'tsutaya')
    await waitFor(() => expect(screen.getByText('Tsutaya Bookstore')).toBeTruthy())

    // Enter inside a search box must never submit the post form.
    await userEvent_.type(search, '{Enter}')

    expect(onPublished).not.toHaveBeenCalled()
    expect(screen.getByText('Tsutaya Bookstore')).toBeTruthy()
    expect(screen.queryByLabelText(appEn.createPost.locationSearch)).toBeNull()
  })

  it('clears the location chip', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.locationButton }))
    await userEvent_.type(screen.getByLabelText(appEn.createPost.locationSearch), 'russian')
    await waitFor(() => expect(screen.getByText('Russian Market')).toBeTruthy())
    await userEvent_.click(screen.getByText('Russian Market'))

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.removeLocation }))
    expect(screen.queryByText('Russian Market')).toBeNull()
  })
})

/** Submit the enclosing form the way Enter or a click would. */
function fireSubmit() {
  const submit = screen.getByRole('button', { name: appEn.createPost.submit })
  const form = submit.closest('form')
  form?.requestSubmit()
}

/** Drop files the way a browser does: `accept` is not applied here. */
function fireDrop(target: HTMLElement, files: File[]) {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { files } })
  target.dispatchEvent(event)
}
