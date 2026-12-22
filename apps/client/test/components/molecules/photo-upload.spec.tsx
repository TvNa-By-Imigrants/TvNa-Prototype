import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { PhotoUpload } from '@/components/molecules/form/photo-upload'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'

const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

function renderUpload(props: Partial<Parameters<typeof PhotoUpload>[0]> = {}) {
  const onFileChange = vi.fn()
  const view = render(
    <LanguageProvider>
      <PhotoUpload onFileChange={onFileChange} {...props} />
    </LanguageProvider>,
  )
  return { onFileChange, ...view }
}

const file = (type = 'image/png', name = 'photo.png') =>
  new File(['bytes'], name, { type })

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:preview'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  })
})

afterEach(() => {
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: originalCreateObjectURL,
    })
  } else {
    Reflect.deleteProperty(URL, 'createObjectURL')
  }
  if (originalRevokeObjectURL) {
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: originalRevokeObjectURL,
    })
  } else {
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  }
})

describe('PhotoUpload', () => {
  it('emits device files and rejects unsupported formats without uploading', () => {
    const { onFileChange } = renderUpload()
    const input = screen.getByLabelText(appEn.profile.changePhoto) as HTMLInputElement
    expect(input.accept).toBe('image/png,image/jpeg,image/webp')

    fireEvent.change(input, { target: { files: [file('image/gif', 'anim.gif')] } })
    expect(screen.getByRole('alert').textContent).toBe(appEn.profile.photoInvalid)
    expect(onFileChange).not.toHaveBeenCalled()

    const picked = file('image/webp', 'photo.webp')
    fireEvent.change(input, { target: { files: [picked] } })
    expect(onFileChange).toHaveBeenCalledWith(picked)
  })

  it('previews locally and revokes object URLs on replace and unmount', () => {
    const { rerender, unmount } = renderUpload()
    const first = file('image/png', 'first.png')
    const second = file('image/jpeg', 'second.jpg')

    rerender(
      <LanguageProvider>
        <PhotoUpload file={first} onFileChange={vi.fn()} />
      </LanguageProvider>,
    )
    expect(screen.getByAltText(appEn.profile.photoPreview).getAttribute('src')).toBe('blob:preview')

    rerender(
      <LanguageProvider>
        <PhotoUpload file={second} onFileChange={vi.fn()} />
      </LanguageProvider>,
    )
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1)

    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })

  it('shows loading and error state and disables removal while loading', () => {
    const { onFileChange, container } = renderUpload({
      file: file(),
      loading: true,
      error: 'Upload failed',
    })

    expect(screen.getByText(appEn.createPost.photoUploading)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toBe('Upload failed')
    expect(container.querySelector('input[type="url"]')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: appEn.profile.removePhoto }))
    expect(onFileChange).not.toHaveBeenCalled()
  })

  it('removes the selected file through the parent callback', () => {
    const { onFileChange } = renderUpload({ file: file() })

    fireEvent.click(screen.getByRole('button', { name: appEn.profile.removePhoto }))
    expect(onFileChange).toHaveBeenCalledWith(null)
  })
})
