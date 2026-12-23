import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SessionUser } from '@repo/contracts'

import { CreatePostDialog } from '@/components/page/create-post'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { appKm } from '@/i18n/app-km'
import { ApiRequestError } from '@/lib/api'
import { onAuthDialogRequest, takeAuthDialogRequest } from '@/lib/auth-dialog'
import { uploadImage } from '@/lib/cloudinary-upload'
import { createPost } from '@/lib/posts-api'

const toastSuccess = vi.fn()
const toastError = vi.fn()

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}))

vi.mock('@/lib/posts-api', () => ({
  createPost: vi.fn(),
}))

vi.mock('@/lib/cloudinary-upload', () => ({
  uploadImage: vi.fn(),
}))

const mockedCreatePost = vi.mocked(createPost)
const mockedUploadImage = vi.mocked(uploadImage)

const user = {
  id: 'u1',
  name: 'Sok Dara',
  email: 'sok@example.com',
  role: 'user',
  permissions: [],
} as unknown as SessionUser

const noop = () => {}

function renderDialog(onOpenChange: (open: boolean) => void = noop) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const tree = (open: boolean) => (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <CreatePostDialog
          open={open}
          onOpenChange={onOpenChange}
          user={user}
        />
      </LanguageProvider>
    </QueryClientProvider>
  )

  const view = render(tree(true))
  return {
    rerender: (open: boolean) => view.rerender(tree(open)),
    unmount: view.unmount,
  }
}

/** A promise whose resolution the test controls, for ordering assertions. */
function deferred<T = void>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

/** jsdom has no createObjectURL. */
function stubObjectUrl() {
  const create = vi.fn((file: File) => `blob:${file.name}`)
  const revoke = vi.fn()
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))
  return { create, revoke }
}

function image(name: string, type = 'image/png', size = 100) {
  const blob = new Blob([new Uint8Array(size)], { type })
  return new File([blob], name, { type })
}

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  toastSuccess.mockReset()
  toastError.mockReset()
  mockedCreatePost.mockReset().mockResolvedValue({ id: 'post-new' } as never)
  mockedUploadImage.mockReset().mockImplementation(async (file: File) => ({
    secureUrl: `https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/post/u/${file.name}`,
    uploadReceipt: `receipt-${file.name}`,
  }))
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
    renderDialog()
    const body = screen.getByLabelText(appEn.createPost.bodyLabel)

    await userEvent_.click(body)
    await userEvent_.paste('a'.repeat(501))

    const submit = screen.getByRole('button', { name: appEn.createPost.submit })
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(appEn.createPost.errTooLong)).toBeTruthy()

    fireSubmit()
    expect(mockedCreatePost).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })

  it('says nothing to post yet, and Post stays disabled', async () => {
    renderDialog()

    fireSubmit()

    expect(mockedCreatePost).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
    expect(
      (screen.getByRole('button', { name: appEn.createPost.submit }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })

  it('rejects an unsupported file dropped on the body', async () => {
    stubObjectUrl()
    renderDialog()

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
      Array.from({ length: 11 }, (_, index) => image(`p${index}.png`)),
    )

    expect(screen.getByText(appEn.createPost.tooMany)).toBeTruthy()
    expect(document.querySelectorAll('img[src^="blob:"]')).toHaveLength(0)
  })

  it('uploads photos and posts verified URLs with ordered receipts', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), [
      image('first.png'),
      image('second.png'),
    ])
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedUploadImage).toHaveBeenCalledTimes(2)
    expect(mockedUploadImage.mock.calls[0]?.[0]).toBeInstanceOf(File)
    expect(mockedUploadImage.mock.calls[0]?.[1]).toBe('post')
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      photos: [
        'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/post/u/first.png',
        'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/post/u/second.png',
      ],
      photoUploadReceipts: ['receipt-first.png', 'receipt-second.png'],
      image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/post/u/first.png',
    })
  })

  it('keeps the dialog open on upload failure and retries only the failed file', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    renderDialog(onOpenChange)
    mockedUploadImage
      .mockImplementationOnce(async (file: File) => ({
        secureUrl: `https://res.cloudinary.com/demo/image/upload/v1/${file.name}`,
        uploadReceipt: `receipt-${file.name}`,
      }))
      .mockRejectedValueOnce(
        Object.assign(new Error('upload failed'), { uploadReceipt: 'receipt-b.png' }),
      )

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), [
      image('a.png'),
      image('b.png'),
    ])
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByText(appEn.errors.uploadFailed)).toBeTruthy())
    expect(mockedCreatePost).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()

    mockedUploadImage.mockClear()
    mockedUploadImage.mockImplementationOnce(async (file: File) => ({
      secureUrl: `https://res.cloudinary.com/demo/image/upload/v1/${file.name}`,
      uploadReceipt: `receipt-${file.name}`,
    }))
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedUploadImage).toHaveBeenCalledTimes(1)
    expect(mockedUploadImage.mock.calls[0]?.[2]).toMatchObject({
      existingReceipt: 'receipt-b.png',
    })
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      photos: [
        'https://res.cloudinary.com/demo/image/upload/v1/a.png',
        'https://res.cloudinary.com/demo/image/upload/v1/b.png',
      ],
      photoUploadReceipts: ['receipt-a.png', 'receipt-b.png'],
    })
  })

  it('aborts active uploads when the dialog is cancelled', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    let signal: AbortSignal | undefined
    mockedUploadImage.mockImplementation(
      (_file, _purpose, options) =>
        new Promise((_resolve, reject) => {
          signal = options?.signal
          options?.signal?.addEventListener('abort', () => {
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
          })
        }),
    )
    renderDialog(onOpenChange)

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), image('slow.png'))
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(1))

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.cancel }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(signal?.aborted).toBe(true)
    expect(mockedCreatePost).not.toHaveBeenCalled()
  })

  it('stops queued uploads after cancelling more photos than the worker pool', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    const signals: AbortSignal[] = []
    mockedUploadImage.mockImplementation(
      (_file, _purpose, options) =>
        new Promise((_resolve, reject) => {
          if (options?.signal) signals.push(options.signal)
          options?.signal?.addEventListener('abort', () => {
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
          })
        }),
    )
    renderDialog(onOpenChange)

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(
      screen.getByLabelText(appEn.createPost.photoInput),
      Array.from({ length: 5 }, (_, index) => image(`q${index}.png`)),
    )
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(3))

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.cancel }))
    await act(async () => {
      await Promise.resolve()
    })

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(mockedUploadImage).toHaveBeenCalledTimes(3)
    expect(signals).toHaveLength(3)
    expect(signals.every((signal) => signal.aborted)).toBe(true)
    expect(mockedCreatePost).not.toHaveBeenCalled()
  })

  it('does not let a cancelled submission reset a newly opened draft', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    const pending: Array<{
      file: File
      signal?: AbortSignal
      reject: (reason: unknown) => void
    }> = []
    mockedUploadImage.mockImplementation(
      (file: File, _purpose, options) =>
        new Promise((_resolve, reject) => {
          pending.push({ file, signal: options?.signal, reject })
        }),
    )
    const { rerender } = renderDialog(onOpenChange)
    const abort = () => Object.assign(new Error('aborted'), { name: 'AbortError' })

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), [
      image('old.png'),
    ])
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))
    await waitFor(() => expect(pending).toHaveLength(1))

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.cancel }))
    rerender(false)
    rerender(true)

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), [
      image('fresh.png'),
    ])
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))
    await waitFor(() => expect(pending).toHaveLength(2))

    await act(async () => {
      pending[0]!.reject(abort())
      await Promise.resolve()
    })

    const submitting = screen.getByRole('button', {
      name: appEn.createPost.submitting,
    }) as HTMLButtonElement
    expect(submitting.disabled).toBe(true)

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.cancel }))
    expect(pending[1]!.signal?.aborted).toBe(true)
    await act(async () => {
      pending[1]!.reject(abort())
      await Promise.resolve()
    })
  })

  it('keeps a finished photo when remove is clicked during upload, and publishes both', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    const first = deferred<{ secureUrl: string; uploadReceipt: string }>()
    const second = deferred<{ secureUrl: string; uploadReceipt: string }>()
    mockedUploadImage.mockImplementation((file: File) =>
      file.name === 'first.png' ? first.promise : second.promise,
    )
    renderDialog(onOpenChange)

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), [
      image('first.png'),
      image('second.png'),
    ])
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(2))

    await act(async () => {
      first.resolve({
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/first.png',
        uploadReceipt: 'receipt-first.png',
      })
    })
    await waitFor(() =>
      expect(screen.getAllByText(appEn.createPost.photoUploading)).toHaveLength(1),
    )
    await userEvent_.click(
      screen.getAllByRole('button', { name: appEn.createPost.removePhoto })[0]!,
    )

    await act(async () => {
      second.resolve({
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/second.png',
        uploadReceipt: 'receipt-second.png',
      })
    })

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      photos: [
        'https://res.cloudinary.com/demo/image/upload/v1/tvna/first.png',
        'https://res.cloudinary.com/demo/image/upload/v1/tvna/second.png',
      ],
      photoUploadReceipts: ['receipt-first.png', 'receipt-second.png'],
      image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/first.png',
    })
  })

  it('keeps an uploading photo when remove is clicked, and publishes both', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    const first = deferred<{ secureUrl: string; uploadReceipt: string }>()
    const second = deferred<{ secureUrl: string; uploadReceipt: string }>()
    let secondSignal: AbortSignal | undefined
    mockedUploadImage.mockImplementation((file: File, _purpose, options) => {
      if (file.name === 'first.png') return first.promise
      secondSignal = options?.signal
      return second.promise
    })
    renderDialog()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), [
      image('first.png'),
      image('second.png'),
    ])
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(2))

    await act(async () => {
      first.resolve({
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/first.png',
        uploadReceipt: 'receipt-first.png',
      })
    })
    await waitFor(() =>
      expect(screen.getAllByText(appEn.createPost.photoUploading)).toHaveLength(1),
    )
    await userEvent_.click(
      screen.getAllByRole('button', { name: appEn.createPost.removePhoto })[1]!,
    )
    expect(secondSignal?.aborted).toBe(false)

    await act(async () => {
      second.resolve({
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/second.png',
        uploadReceipt: 'receipt-second.png',
      })
    })

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(toastError).not.toHaveBeenCalled()
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      photos: [
        'https://res.cloudinary.com/demo/image/upload/v1/tvna/first.png',
        'https://res.cloudinary.com/demo/image/upload/v1/tvna/second.png',
      ],
      photoUploadReceipts: ['receipt-first.png', 'receipt-second.png'],
      image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/first.png',
    })
  })

  it('publishes the post with optional title and resets the draft', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.titleLabel), 'Evening stroll')
    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), '  Walking along Koh Norea  ')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      title: 'Evening stroll',
      body: 'Walking along Koh Norea',
      location: null,
      locationUrl: null,
    })
    expect(toastSuccess).toHaveBeenCalledTimes(1)
  })

  it('publishing awaits community invalidation before closing the dialog', async () => {
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    const invalidation = deferred()
    const invalidateSpy = vi
      .spyOn(QueryClient.prototype, 'invalidateQueries')
      .mockReturnValue(invalidation.promise)

    try {
      renderDialog(onOpenChange)

      await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Hello feed')
      await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

      await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))

      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['community-posts'] })
      // Dialog stays open and no success feedback until invalidation resolves.
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(toastSuccess).not.toHaveBeenCalled()

      await act(async () => {
        invalidation.resolve()
      })

      await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1))
      expect(onOpenChange).toHaveBeenCalledWith(false)
    } finally {
      invalidateSpy.mockRestore()
    }
  })

  it('allows filling location name and custom URL and submits both', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Thrifting fun')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.locationButton }))

    const nameInput = screen.getByLabelText(appEn.createPost.locationNameLabel)
    const urlInput = screen.getByLabelText(appEn.createPost.locationUrlLabel)

    await userEvent_.type(nameInput, 'Russian Market (TTP)')
    await userEvent_.type(urlInput, 'https://maps.google.com/?q=Russian+Market')

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      body: 'Thrifting fun',
      location: 'Russian Market (TTP)',
      locationUrl: 'https://maps.google.com/?q=Russian+Market',
    })
  })

  it('disables submit and shows error if location URL is invalid', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Good coffee')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.locationButton }))

    const nameInput = screen.getByLabelText(appEn.createPost.locationNameLabel)
    const urlInput = screen.getByLabelText(appEn.createPost.locationUrlLabel)

    await userEvent_.type(nameInput, 'Cafe Amazon')
    await userEvent_.type(urlInput, 'not-a-valid-url')

    const submit = screen.getByRole('button', { name: appEn.createPost.submit })
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(appEn.createPost.errInvalidUrl)).toBeTruthy()
  })

  it('disables submit if location URL is provided without a location name', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Good food')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.locationButton }))

    const urlInput = screen.getByLabelText(appEn.createPost.locationUrlLabel)
    await userEvent_.type(urlInput, 'https://maps.google.com/?q=Food')

    const submit = screen.getByRole('button', { name: appEn.createPost.submit })
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(appEn.createPost.errLocationNameRequired)).toBeTruthy()
  })

  it('clears the location and can publish without it', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Quick stop')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.locationButton }))

    const nameInput = screen.getByLabelText(appEn.createPost.locationNameLabel)
    await userEvent_.type(nameInput, 'Riverside')

    // Click remove location in the open section
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.removeLocation }))

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      body: 'Quick stop',
      location: null,
      locationUrl: null,
    })
  })

  it('adds a supported photo dropped on the body and opens the photo zone', async () => {
    stubObjectUrl()
    renderDialog()

    fireDrop(screen.getByLabelText(appEn.createPost.bodyLabel), [
      image('drop.png', 'image/png'),
    ])

    await waitFor(() => expect(screen.getByLabelText(appEn.createPost.photoInput)).toBeTruthy())
    expect(document.querySelector('img[src="blob:drop.png"]')).not.toBeNull()
  })

  it('hides the add-more tile once ten photos are attached', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(
      screen.getByLabelText(appEn.createPost.photoInput),
      Array.from({ length: 10 }, (_, index) => image(`cap${index}.png`)),
    )

    expect(document.querySelectorAll('img[src^="blob:"]')).toHaveLength(10)
    expect(screen.queryByText(appEn.createPost.photoAddMore)).toBeNull()
  })

  it('reveals the photo picker and toggles the location panel from the footer', async () => {
    stubObjectUrl()
    const userEvent_ = userEvent.setup()
    renderDialog()

    const photoButton = screen.getByRole('button', { name: appEn.createPost.photoButton })
    expect(photoButton.getAttribute('aria-pressed')).toBe('false')
    await userEvent_.click(photoButton)
    expect(photoButton.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByLabelText(appEn.createPost.photoInput)).toBeTruthy()

    const locationButton = screen.getByRole('button', { name: appEn.createPost.locationButton })
    expect(locationButton.getAttribute('aria-pressed')).toBe('false')
    await userEvent_.click(locationButton)
    expect(locationButton.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByLabelText(appEn.createPost.locationNameLabel)).toBeTruthy()

    await userEvent_.click(locationButton)
    expect(locationButton.getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByLabelText(appEn.createPost.locationNameLabel)).toBeNull()
  })

  it('removes a collapsed location chip and publishes without a location', async () => {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Chip stop')
    const locationButton = screen.getByRole('button', { name: appEn.createPost.locationButton })
    await userEvent_.click(locationButton)
    await userEvent_.type(
      screen.getByLabelText(appEn.createPost.locationNameLabel),
      'Wat Phnom',
    )
    // Closing the panel renders the collapsed chip for the same location.
    await userEvent_.click(locationButton)
    expect(screen.getByText('Wat Phnom')).toBeTruthy()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.removeLocation }))

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0]).toMatchObject({
      body: 'Chip stop',
      location: null,
      locationUrl: null,
    })
  })

  it('starts a fresh draft when the dialog is reopened', async () => {
    const userEvent_ = userEvent.setup()
    const { rerender } = renderDialog()

    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Half-written draft')

    rerender(false)
    rerender(true)

    const body = screen.getByLabelText(appEn.createPost.bodyLabel) as HTMLTextAreaElement
    expect(body.value).toBe('')
  })

  it('revokes every tracked object URL when the dialog unmounts', async () => {
    const { revoke } = stubObjectUrl()
    const userEvent_ = userEvent.setup()
    const { unmount } = renderDialog()

    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.photoButton }))
    await userEvent_.upload(screen.getByLabelText(appEn.createPost.photoInput), image('leak.png'))

    unmount()

    expect(revoke).toHaveBeenCalledWith('blob:leak.png')
  })

  it('opens the auth dialog instead of toasting on an unauthorized publish', async () => {
    const userEvent_ = userEvent.setup()
    const handler = vi.fn()
    const unsubscribe = onAuthDialogRequest(handler)
    mockedCreatePost.mockRejectedValueOnce(
      new ApiRequestError('Unauthorized', 'UNAUTHORIZED', 401),
    )

    try {
      renderDialog()
      await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Needs login')
      await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

      await waitFor(() => expect(handler).toHaveBeenCalledTimes(1))
      expect(takeAuthDialogRequest()).toBe('login')
      expect(toastError).not.toHaveBeenCalled()
    } finally {
      unsubscribe()
    }
  })

  it('toasts on a generic publish failure and keeps the dialog open', async () => {
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    mockedCreatePost.mockRejectedValueOnce(new Error('gateway down'))

    renderDialog(onOpenChange)
    await userEvent_.type(screen.getByLabelText(appEn.createPost.bodyLabel), 'Try again')
    await userEvent_.click(screen.getByRole('button', { name: appEn.createPost.submit }))

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(appEn.createPost.errPublishFailed),
    )
    expect(onOpenChange).not.toHaveBeenCalled()
    const submit = screen.getByRole('button', { name: appEn.createPost.submit })
    expect((submit as HTMLButtonElement).disabled).toBe(false)
  })
})

/** Submit the enclosing form the way Enter or a click would. */
describe('CreatePostDialog title limit characterization (T15)', () => {
  async function fillForm(title: string) {
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.click(screen.getByLabelText(appEn.createPost.titleLabel))
    await userEvent_.paste(title)
    await userEvent_.click(screen.getByLabelText(appEn.createPost.bodyLabel))
    await userEvent_.paste('Hello BKK1')

    return screen.getByRole('button', { name: appEn.createPost.submit }) as HTMLButtonElement
  }

  it('disables Post and raises an alert for a 101-character title', async () => {
    const submit = await fillForm('a'.repeat(101))

    expect(submit.disabled).toBe(true)
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it('accepts a title of exactly 100 characters', async () => {
    const submit = await fillForm('a'.repeat(100))

    expect(submit.disabled).toBe(false)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('CreatePostDialog title limit message (D26)', () => {
  it.each([
    ['en', appEn],
    ['km', appKm],
  ] as const)('explains an over-limit title in %s', async (language, dictionary) => {
    localStorage.setItem('tvna-language', language)
    const userEvent_ = userEvent.setup()
    renderDialog()

    await userEvent_.click(screen.getByLabelText(dictionary.createPost.titleLabel))
    await userEvent_.paste('a'.repeat(101))
    await userEvent_.click(screen.getByLabelText(dictionary.createPost.bodyLabel))
    await userEvent_.paste('Hello BKK1')

    expect(screen.getByRole('alert').textContent).toBe(dictionary.createPost.errTitleTooLong)
  })
})

describe('CreatePostDialog while submitting', () => {
  const uploaded = (name: string) => ({
    secureUrl: `https://res.cloudinary.com/demo/image/upload/v1/tvna/${name}`,
    uploadReceipt: `receipt-${name}`,
  })
  const label = (text: string) => screen.getByLabelText(text)
  const button = (name: string) => screen.getByRole('button', { name })
  // `element.disabled` ignores a disabled fieldset; `:disabled` does not.
  const isDisabled = (element: HTMLElement) => element.matches(':disabled')

  async function attachPhoto(userEvent_: ReturnType<typeof userEvent.setup>) {
    stubObjectUrl()
    await userEvent_.click(button(appEn.createPost.photoButton))
    await userEvent_.upload(label(appEn.createPost.photoInput), image('first.png'))
  }

  it('locks every field during upload and publishes what is on screen', async () => {
    const userEvent_ = userEvent.setup()
    const upload = deferred<ReturnType<typeof uploaded>>()
    mockedUploadImage.mockReturnValue(upload.promise)
    renderDialog()

    await userEvent_.type(label(appEn.createPost.bodyLabel), 'Hello')
    await attachPhoto(userEvent_)
    await userEvent_.click(button(appEn.createPost.locationButton))
    await userEvent_.click(button(appEn.createPost.submit))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(1))

    const locked = [
      label(appEn.createPost.titleLabel),
      label(appEn.createPost.bodyLabel),
      label(appEn.createPost.photoInput),
      label(appEn.createPost.locationNameLabel),
      label(appEn.createPost.locationUrlLabel),
      button(appEn.createPost.photoAddMore),
      button(appEn.createPost.removePhoto),
      button(appEn.createPost.removeLocation),
      button(appEn.createPost.photoButton),
      button(appEn.createPost.locationButton),
    ]
    expect(locked.filter((element) => !isDisabled(element))).toEqual([])
    expect(isDisabled(button(appEn.createPost.cancel))).toBe(false)

    await userEvent_.type(label(appEn.createPost.bodyLabel), ' edited')
    const shown = (label(appEn.createPost.bodyLabel) as HTMLTextAreaElement).value
    await act(async () => upload.resolve(uploaded('first.png')))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0].body).toBe(shown)
  })

  it('ignores a photo dropped during upload and still publishes the post', async () => {
    const userEvent_ = userEvent.setup()
    const upload = deferred<ReturnType<typeof uploaded>>()
    mockedUploadImage.mockReturnValue(upload.promise)
    renderDialog()

    await attachPhoto(userEvent_)
    await userEvent_.click(button(appEn.createPost.submit))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(1))

    const drop = fireDrop(label(appEn.createPost.bodyLabel), [image('late.png')])
    // Otherwise the browser would navigate to the dropped image.
    expect(drop.defaultPrevented).toBe(true)
    expect(document.querySelector('img[src="blob:late.png"]')).toBeNull()

    await act(async () => upload.resolve(uploaded('first.png')))
    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0].photos).toEqual([uploaded('first.png').secureUrl])
  })

  it('keeps the only photo of a post without a caption', async () => {
    const userEvent_ = userEvent.setup()
    const upload = deferred<ReturnType<typeof uploaded>>()
    mockedUploadImage.mockReturnValue(upload.promise)
    renderDialog()

    await userEvent_.type(label(appEn.createPost.titleLabel), 'Title only')
    await attachPhoto(userEvent_)
    await userEvent_.click(button(appEn.createPost.submit))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(1))
    await userEvent_.click(button(appEn.createPost.removePhoto))
    await act(async () => upload.resolve(uploaded('first.png')))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0].photos).toEqual([uploaded('first.png').secureUrl])
  })

  it('unlocks after a failed upload so the draft can be edited and retried', async () => {
    const userEvent_ = userEvent.setup()
    mockedUploadImage.mockRejectedValueOnce(new Error('upload failed'))
    renderDialog()

    await userEvent_.type(label(appEn.createPost.bodyLabel), 'Hello')
    await attachPhoto(userEvent_)
    await userEvent_.click(button(appEn.createPost.submit))
    await waitFor(() => expect(screen.getByText(appEn.errors.uploadFailed)).toBeTruthy())

    await userEvent_.type(label(appEn.createPost.bodyLabel), ' again')
    await userEvent_.click(button(appEn.createPost.submit))

    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))
    expect(mockedCreatePost.mock.calls[0][0].body).toBe('Hello again')
  })

  it('stays locked while the post is being created, then unlocks if that fails', async () => {
    const userEvent_ = userEvent.setup()
    let failCreate!: (error: Error) => void
    mockedCreatePost.mockReturnValue(
      new Promise<never>((_resolve, reject) => {
        failCreate = reject
      }),
    )
    renderDialog()

    await userEvent_.type(label(appEn.createPost.bodyLabel), 'Hello')
    await userEvent_.click(button(appEn.createPost.locationButton))
    await userEvent_.type(label(appEn.createPost.locationNameLabel), 'Koh Norea')
    await userEvent_.click(button(appEn.createPost.locationButton))
    await userEvent_.click(button(appEn.createPost.submit))
    await waitFor(() => expect(mockedCreatePost).toHaveBeenCalledTimes(1))

    // The location is collapsed to a chip here, which has its own remove button.
    expect(isDisabled(button(appEn.createPost.removeLocation))).toBe(true)
    expect(isDisabled(label(appEn.createPost.bodyLabel))).toBe(true)

    await act(async () => failCreate(new Error('server down')))
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    expect(isDisabled(label(appEn.createPost.bodyLabel))).toBe(false)
    expect(isDisabled(button(appEn.createPost.removeLocation))).toBe(false)
  })

  it('still closes with Escape during upload and aborts it', async () => {
    const userEvent_ = userEvent.setup()
    const onOpenChange = vi.fn()
    mockedUploadImage.mockReturnValue(new Promise(() => {}))
    renderDialog(onOpenChange)

    await attachPhoto(userEvent_)
    await userEvent_.click(button(appEn.createPost.submit))
    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(1))
    await userEvent_.keyboard('{Escape}')

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(mockedUploadImage.mock.calls[0]?.[2]?.signal?.aborted).toBe(true)
  })
})

function fireSubmit() {
  const submit = screen.getByRole('button', { name: appEn.createPost.submit })
  const form = submit.closest('form')
  form?.requestSubmit()
}

/** Drop files the way a browser does: `accept` is not applied here. */
function fireDrop(target: HTMLElement, files: File[]) {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { files } })
  act(() => {
    target.dispatchEvent(event)
  })
  return event
}
