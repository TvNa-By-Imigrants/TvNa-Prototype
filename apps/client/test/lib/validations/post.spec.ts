import { describe, expect, it } from "vitest"

import {
  BODY_MAX_LENGTH,
  createPostFormSchema,
  isValidHttpUrl,
  PHOTO_LIMIT,
  type CreatePostMessages,
} from "@/lib/validations/post"

const mockMessages: CreatePostMessages = {
  bodyTooLong: "Caption exceeds 500 characters.",
  emptyPost: "Post cannot be empty.",
  invalidUrl: "Please enter a valid URL.",
  locationNameRequired: "Please enter a location name for this link.",
  titleTooLong: "Title exceeds 100 characters.",
  tooManyPhotos: "You can add up to 10 photos.",
}

describe("post validation schema", () => {
  const schema = createPostFormSchema(mockMessages)

  it("passes when valid post has caption, photo, and valid location with URL", () => {
    const result = schema.safeParse({
      title: "Trip to Angkor",
      body: "Amazing morning sunrise at Angkor Thom!",
      photos: [{ id: "p1", src: "https://example.com/angkor.jpg" }],
      location: "Angkor Thom",
      locationUrl: "https://maps.google.com/?q=Angkor+Thom",
    })

    expect(result.success).toBe(true)
  })

  it("passes when only caption is provided", () => {
    const result = schema.safeParse({
      body: "Simple thought of the day",
      photos: [],
    })

    expect(result.success).toBe(true)
  })

  it("passes when only photo is provided without caption", () => {
    const result = schema.safeParse({
      body: "",
      photos: [{ id: "p1", src: "blob:photo-1" }],
    })

    expect(result.success).toBe(true)
  })

  it("fails when both caption and photos are empty", () => {
    const result = schema.safeParse({
      body: "   ",
      photos: [],
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(mockMessages.emptyPost)
    }
  })

  it("fails when caption exceeds BODY_MAX_LENGTH (500 chars)", () => {
    const result = schema.safeParse({
      body: "a".repeat(BODY_MAX_LENGTH + 1),
      photos: [],
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(mockMessages.bodyTooLong)
    }
  })

  it("fails when photos exceed PHOTO_LIMIT (10)", () => {
    const photos = Array.from({ length: PHOTO_LIMIT + 1 }, (_, i) => ({
      id: `p-${i}`,
      src: `blob:p-${i}`,
    }))

    const result = schema.safeParse({
      body: "Photos dump",
      photos,
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(mockMessages.tooManyPhotos)
    }
  })

  it("accepts exactly PHOTO_LIMIT photos", () => {
    const photos = Array.from({ length: PHOTO_LIMIT }, (_, i) => ({
      id: `p-${i}`,
      src: `blob:p-${i}`,
    }))

    expect(createPostFormSchema(mockMessages).safeParse({ body: "Ten", photos }).success).toBe(true)
  })

  it("passes when location is completely optional/empty", () => {
    const result = schema.safeParse({
      body: "No location attached",
      photos: [],
      location: "",
      locationUrl: "",
    })

    expect(result.success).toBe(true)
  })

  it("passes when only location name is provided without URL", () => {
    const result = schema.safeParse({
      body: "Walking around town",
      photos: [],
      location: "Russian Market",
      locationUrl: "",
    })

    expect(result.success).toBe(true)
  })

  it("fails when location URL is invalid", () => {
    const result = schema.safeParse({
      body: "Invalid link test",
      photos: [],
      location: "Somewhere",
      locationUrl: "htp://bad-link",
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message === mockMessages.invalidUrl)).toBe(true)
    }
  })

  it("fails when location URL is provided without location name", () => {
    const result = schema.safeParse({
      body: "Missing name test",
      photos: [],
      location: "   ",
      locationUrl: "https://maps.google.com/?q=Test",
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(
        result.error.issues.some((i) => i.message === mockMessages.locationNameRequired),
      ).toBe(true)
    }
  })
})

describe("isValidHttpUrl helper", () => {
  it("returns true for empty or whitespace strings", () => {
    expect(isValidHttpUrl("")).toBe(true)
    expect(isValidHttpUrl("   ")).toBe(true)
  })

  it("returns true for valid http and https URLs", () => {
    expect(isValidHttpUrl("http://example.com")).toBe(true)
    expect(isValidHttpUrl("https://maps.app.goo.gl/xyz")).toBe(true)
    expect(isValidHttpUrl("https://www.google.com/maps?q=Phnom+Penh")).toBe(true)
  })

  it("returns false for non-http(s) protocols or malformed URLs", () => {
    expect(isValidHttpUrl("ftp://files.example.com")).toBe(false)
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false)
    expect(isValidHttpUrl("not-a-url")).toBe(false)
  })
})

describe("post title limit (D26)", () => {
  const schema = createPostFormSchema(mockMessages)

  it("reports the title message past 100 characters", () => {
    const result = schema.safeParse({ title: "a".repeat(101), body: "Hello" })

    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      mockMessages.titleTooLong,
    ])
  })

  it("trims before measuring the title", () => {
    const result = schema.safeParse({ title: `  ${"a".repeat(100)}  `, body: "Hello" })

    expect(result.success).toBe(true)
  })
})
