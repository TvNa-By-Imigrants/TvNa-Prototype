import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { EditProfileDialog } from '@/components/page/profile'
import type { Profile } from '@/types/profile'
import { LanguageProvider } from '@/i18n'
import { appEn } from '@/i18n/app-en'
import { ApiRequestError } from '@/lib/api'
import { usePermissions } from '@/lib/permissions'
import { ProfileProvider, useProfileContext } from '@/lib/profile-context'
import { uploadImage } from '@/lib/cloudinary-upload'
import { updateCurrentUserProfile } from '@/lib/users-api'

const navigate = vi.fn()
const toastSuccess = vi.fn()
const routerState = vi.hoisted(() => ({ pathname: '/profile' }))
const refresh = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  useRouterState: ({ select }: { select?: (state: unknown) => unknown }) =>
    select ? select({ location: { pathname: routerState.pathname } }) : { location: { pathname: routerState.pathname } },
}))

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: vi.fn(),
  },
}))

vi.mock('@/lib/permissions', () => ({
  usePermissions: vi.fn(),
}))

vi.mock('@/lib/users-api', () => ({
  updateCurrentUserProfile: vi.fn(),
}))

vi.mock('@/lib/cloudinary-upload', () => ({
  uploadImage: vi.fn(),
}))

vi.mocked(usePermissions).mockReturnValue({
  refresh,
} as never)

const mockedUpdateProfile = vi.mocked(updateCurrentUserProfile)
const mockedUploadImage = vi.mocked(uploadImage)

const owner: Profile = {
  handle: 'dara',
  sourceHandle: 'dara',
  owner: true,
  name: 'Dara',
  bio: 'Thrift hunter | Vintage lover',
  bioKm: 'អ្នករកឥវ៉ាន់ចាស់ | ស្រឡាញ់របស់បុរាណ',
  location: 'Phnom Penh, Cambodia',
  locationKm: 'ភ្នំពេញ កម្ពុជា',
  joined: 'March 2025',
  followers: 256,
  following: 180,
}

const otherUser: Profile = {
  handle: 'chayy',
  sourceHandle: 'chayy',
  name: 'Chayy',
  bio: 'Community helper',
  bioKm: 'ជំនួយការសហគមន៍',
  location: 'Phnom Penh, Cambodia',
  locationKm: 'ភ្នំពេញ កម្ពុជា',
  joined: 'January 2025',
  followers: 128,
  following: 95,
}

function AvatarProbe() {
  const { getOwnerProfile } = useProfileContext()
  return <span data-testid="avatar-url">{getOwnerProfile()?.avatar ?? 'none'}</span>
}

function renderDialog(onOpenChange = vi.fn()) {
  const view = render(
    <LanguageProvider>
      <ProfileProvider initialProfiles={[owner, otherUser]}>
        <EditProfileDialog open onOpenChange={onOpenChange} profile={owner} />
        <AvatarProbe />
      </ProfileProvider>
    </LanguageProvider>,
  )
  return { onOpenChange, ...view }
}

const originalCreateObjectURL = URL.createObjectURL

afterEach(() => {
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: originalCreateObjectURL,
    })
  } else {
    Reflect.deleteProperty(URL, 'createObjectURL')
  }
})

beforeEach(() => {
  localStorage.setItem('tvna-language', 'en')
  navigate.mockReset()
  toastSuccess.mockReset()
  refresh.mockReset().mockResolvedValue(undefined)
  mockedUpdateProfile.mockReset().mockImplementation(async (input) => ({
    id: 'u1',
    name: input.name,
    firstName: null,
    lastName: null,
    image: input.image !== undefined ? input.image : owner.avatar ?? null,
    bio: input.bio,
    location: input.location,
    createdAt: '2026-01-01T00:00:00.000Z',
  }))
  routerState.pathname = '/profile'
  mockedUploadImage.mockReset().mockResolvedValue({
    secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/avatar/u/avatar.png',
    uploadReceipt: 'receipt-avatar',
  })
})

describe('EditProfileDialog', () => {
  it('blocks invalid handle, taken handle, and over-limit bio', async () => {
    const user = userEvent.setup()
    renderDialog()

    const handle = screen.getByLabelText(appEn.profile.handle)
    await user.clear(handle)
    await user.type(handle, 'AB')
    const bio = screen.getByLabelText(appEn.profile.bio)
    await user.clear(bio)
    fireEvent.change(bio, { target: { value: 'x'.repeat(161) } })
    await user.click(screen.getByRole('button', { name: appEn.profile.save }))

    expect(screen.getByText(appEn.profile.errHandleFormat)).toBeTruthy()
    expect(screen.getByText(appEn.profile.errBioLong)).toBeTruthy()
    expect(toastSuccess).not.toHaveBeenCalled()

    // The error clears as soon as the field is corrected.
    await user.clear(handle)
    await user.type(handle, 'chayy')
    expect(screen.queryByText(appEn.profile.errHandleFormat)).toBeNull()
    await user.click(screen.getByRole('button', { name: appEn.profile.save }))
    expect(await screen.findByText(appEn.profile.errHandleTaken)).toBeTruthy()
  })

  it('saves valid edits, toasts, closes, and follows a handle change', async () => {
    const user = userEvent.setup()
    const { onOpenChange } = renderDialog()

    await user.clear(screen.getByLabelText(appEn.profile.name))
    await user.type(screen.getByLabelText(appEn.profile.name), 'Dara X')
    await user.clear(screen.getByLabelText(appEn.profile.handle))
    await user.type(screen.getByLabelText(appEn.profile.handle), 'dara2')
    await user.click(screen.getByRole('button', { name: appEn.profile.save }))

    await waitFor(() => expect(toastSuccess).toHaveBeenCalled(), { timeout: 2000 })
    expect(mockedUpdateProfile.mock.calls[0]?.[0]).not.toHaveProperty('image')
    expect(mockedUpdateProfile.mock.calls[0]?.[0]).not.toHaveProperty('imageUploadReceipt')
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(navigate).toHaveBeenCalledWith({ to: '/profile/$handle', params: { handle: 'dara2' } })
  })

  it('stays put when renaming from a non-profile page', async () => {
    routerState.pathname = '/place'
    const user = userEvent.setup()
    renderDialog()

    await user.clear(screen.getByLabelText(appEn.profile.handle))
    await user.type(screen.getByLabelText(appEn.profile.handle), 'dara2')
    await user.click(screen.getByRole('button', { name: appEn.profile.save }))

    await waitFor(() => expect(toastSuccess).toHaveBeenCalled(), { timeout: 2000 })
    expect(navigate).not.toHaveBeenCalled()
  })

  it('restores the JPG/PNG/WebP picker, local preview, and helper hint', async () => {
    const createObjectURL = vi.fn(() => 'blob:http://localhost/avatar-preview')
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    })
    const { container } = renderDialog()
    const input = screen.getByLabelText(appEn.profile.changePhoto) as HTMLInputElement

    expect(input.accept).toBe('image/png,image/jpeg,image/webp')
    expect(container.querySelector('input[type="url"]')).toBeNull()
    expect(screen.getByText(appEn.profile.photoHint)).toBeTruthy()
    fireEvent.change(input, {
      target: { files: [new File(['photo'], 'avatar.jpg', { type: 'image/jpeg' })] },
    })

    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(screen.getByAltText(appEn.profile.photoPreview).getAttribute('src')).toBe(
      'blob:http://localhost/avatar-preview',
    )
  })

  it('persists bio, location, and avatar removal through the API', async () => {
    const user = userEvent.setup()
    renderDialog()

    const bio = screen.getByLabelText(appEn.profile.bio)
    await user.clear(bio)
    await user.type(bio, 'Updated bio')
    const location = screen.getByLabelText(appEn.profile.location)
    await user.clear(location)
    await user.type(location, 'Updated location')
    await user.click(screen.getByRole('button', { name: appEn.profile.removePhoto }))
    expect(screen.queryByAltText(appEn.profile.photoPreview)).toBeNull()
    await user.click(screen.getByRole('button', { name: appEn.profile.save }))

    await waitFor(() =>
      expect(mockedUpdateProfile).toHaveBeenCalledWith({
        name: owner.name,
        image: null,
        bio: 'Updated bio',
        location: 'Updated location',
      }),
    )
    expect((await screen.findByTestId('avatar-url')).textContent).toBe('none')
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('uploads a picked photo and submits the verified URL with its receipt', async () => {
    const user = userEvent.setup()
    renderDialog()

    const input = screen.getByLabelText(appEn.profile.changePhoto) as HTMLInputElement
    const file = new File(['photo-bytes'], 'avatar.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [file] } })

    await user.click(screen.getByRole('button', { name: appEn.profile.save }))

    await waitFor(() =>
      expect(mockedUpdateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          name: owner.name,
          image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/avatar/u/avatar.png',
          imageUploadReceipt: 'receipt-avatar',
        }),
      ),
    )
    expect(mockedUploadImage).toHaveBeenCalledWith(
      file,
      'avatar',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(JSON.stringify(mockedUpdateProfile.mock.calls[0]?.[0])).not.toContain('data:image')
  })

  it('reuses the verified avatar URL and receipt when a failed save is retried', async () => {
    const user = userEvent.setup()
    mockedUpdateProfile.mockRejectedValueOnce(new Error('handle already taken'))
    renderDialog()

    const input = screen.getByLabelText(appEn.profile.changePhoto) as HTMLInputElement
    const file = new File(['photo-bytes'], 'avatar.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [file] } })

    await user.click(screen.getByRole('button', { name: appEn.profile.save }))
    await waitFor(() => expect(mockedUpdateProfile).toHaveBeenCalledTimes(1))
    expect(mockedUploadImage).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: appEn.profile.save }) as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    )

    await user.click(screen.getByRole('button', { name: appEn.profile.save }))
    await waitFor(() => expect(mockedUpdateProfile).toHaveBeenCalledTimes(2))
    expect(mockedUploadImage).toHaveBeenCalledTimes(1)
    expect(mockedUpdateProfile.mock.calls[1]?.[0]).toMatchObject({
      image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/avatar/u/avatar.png',
      imageUploadReceipt: 'receipt-avatar',
    })
  })

  it('re-uploads the avatar when the server rejects the cached receipt', async () => {
    const user = userEvent.setup()
    mockedUpdateProfile.mockRejectedValueOnce(
      new ApiRequestError('bad receipt', 'UPLOAD_RECEIPT_INVALID', 400),
    )
    renderDialog()

    const input = screen.getByLabelText(appEn.profile.changePhoto) as HTMLInputElement
    const file = new File(['photo-bytes'], 'avatar.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [file] } })

    await user.click(screen.getByRole('button', { name: appEn.profile.save }))
    await waitFor(() => expect(mockedUpdateProfile).toHaveBeenCalledTimes(1))
    expect(mockedUploadImage).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: appEn.profile.save }) as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    )

    await user.click(screen.getByRole('button', { name: appEn.profile.save }))
    await waitFor(() => expect(mockedUpdateProfile).toHaveBeenCalledTimes(2))
    expect(mockedUploadImage).toHaveBeenCalledTimes(2)
    expect(mockedUpdateProfile.mock.calls[1]?.[0]).toMatchObject({
      image: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/avatar/u/avatar.png',
      imageUploadReceipt: 'receipt-avatar',
    })
  })

  it('does not update the profile when the avatar upload fails', async () => {
    const user = userEvent.setup()
    mockedUploadImage.mockRejectedValueOnce(new Error('upload failed'))
    renderDialog()

    const input = screen.getByLabelText(appEn.profile.changePhoto) as HTMLInputElement
    fireEvent.change(input, {
      target: { files: [new File(['photo-bytes'], 'avatar.png', { type: 'image/png' })] },
    })
    await user.click(screen.getByRole('button', { name: appEn.profile.save }))

    await waitFor(() => expect(mockedUploadImage).toHaveBeenCalledTimes(1))
    expect(mockedUpdateProfile).not.toHaveBeenCalled()
  })
})
