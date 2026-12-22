import { describe, expect, it, vi } from 'vitest'

import {
  PHOTO_LIMIT,
  addPhotos,
  isAcceptedPhoto,
  releasePhotos,
  type Photo,
} from '@/components/page/create-post/photos'

function file(type: string, name = 'photo', size = 100): File {
  const blob = new Blob([new Uint8Array(size)], { type })
  return new File([blob], `${name}.${type.split('/')[1]}`, { type })
}

const createUrl = (f: File) => `blob:${f.name}`

describe('addPhotos', () => {
  it('accepts only the allowlisted types', () => {
    expect(isAcceptedPhoto(file('image/png'))).toBe(true)
    expect(isAcceptedPhoto(file('image/jpeg'))).toBe(true)
    expect(isAcceptedPhoto(file('image/webp'))).toBe(true)
    expect(isAcceptedPhoto(file('image/gif'))).toBe(false)
    expect(isAcceptedPhoto(file('application/pdf'))).toBe(false)
  })

  it('adds nothing when no file was picked', () => {
    const current: Photo[] = []
    expect(addPhotos(current, [], createUrl)).toEqual({ photos: current, error: null })
  })

  it('rejects a batch containing one bad file and keeps the list untouched', () => {
    const result = addPhotos(
      [],
      [file('image/png', 'ok'), file('image/gif', 'bad')],
      createUrl,
    )

    expect(result.error).toBe('unsupported')
    expect(result.photos).toEqual([])
  })

  it('counts from the current list so two drops cannot both pass the cap', () => {
    const first = addPhotos([], [file('image/png', 'a')], createUrl)
    expect(first.photos).toHaveLength(1)

    const second = addPhotos(
      first.photos,
      Array.from({ length: PHOTO_LIMIT - 1 }, (_, index) =>
        file('image/png', `extra-${index}`),
      ),
      createUrl,
    )
    expect(second.photos).toHaveLength(PHOTO_LIMIT)
    expect(second.error).toBeNull()

    const third = addPhotos(second.photos, [file('image/png', 'overflow')], createUrl)
    expect(third.error).toBe('too-many')
    expect(third.photos).toHaveLength(PHOTO_LIMIT)
  })

  it('accepts exactly ten photos and rejects an eleventh', () => {
    const ten = addPhotos(
      [],
      Array.from({ length: 10 }, (_, index) => file('image/png', `p${index}`)),
      createUrl,
    )
    expect(PHOTO_LIMIT).toBe(10)
    expect(ten.error).toBeNull()
    expect(ten.photos).toHaveLength(10)

    const eleven = addPhotos(
      [],
      Array.from({ length: 11 }, (_, index) => file('image/png', `q${index}`)),
      createUrl,
    )
    expect(eleven.error).toBe('too-many')
    expect(eleven.photos).toEqual([])
  })

  it('refuses a full list outright', () => {
    const full: Photo[] = Array.from({ length: PHOTO_LIMIT }, (_, index) => ({
      id: String(index),
      src: `blob:${index}`,
      objectUrl: true,
    }))

    expect(addPhotos(full, [file('image/png')], createUrl)).toEqual({
      photos: full,
      error: 'too-many',
    })
  })

  it('gives every photo a unique id', () => {
    const result = addPhotos(
      [],
      [file('image/png', 'a'), file('image/png', 'b')],
      createUrl,
    )
    const ids = result.photos.map((photo) => photo.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('marks picked photos as object URLs so they can be revoked later', () => {
    const result = addPhotos([], [file('image/png', 'a')], createUrl)

    expect(result.photos[0]?.objectUrl).toBe(true)
  })
})

describe('releasePhotos', () => {
  it('revokes only URLs this module created', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    releasePhotos([
      { id: '1', src: 'blob:local', objectUrl: true },
      { id: '2', src: '/assets/seed.webp' },
    ])

    expect(revoke).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledWith('blob:local')
    revoke.mockRestore()
  })
})
