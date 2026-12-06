import { describe, expect, it } from "vitest"

import { placeKeys } from "@/features/places"

describe("place query keys", () => {
  it("keeps the partnered key matching the current tuple", () => {
    expect(placeKeys.partnered(4)).toEqual([
      "places",
      { is_partnered: true, limit: 4 },
    ])
  })

  it("keeps the list key matching the current tuple", () => {
    expect(placeKeys.list({ q: "coffee", category_id: "cafe" })).toEqual([
      "places",
      { q: "coffee", category_id: "cafe" },
    ])
    expect(placeKeys.list({ q: "coffee" })).toEqual([
      "places",
      { q: "coffee" },
    ])
    expect(placeKeys.list({ category_id: "cafe" })).toEqual([
      "places",
      { category_id: "cafe" },
    ])
  })

  it("keeps the detail key matching the current tuple, including the empty form", () => {
    expect(placeKeys.detail("place-1")).toEqual(["place", "place-1"])
    expect(placeKeys.detail(undefined)).toEqual(["place", undefined])
  })

  it("keeps partnered and list keys from colliding", () => {
    expect(placeKeys.partnered(4)).not.toEqual(placeKeys.list({}))
    expect(placeKeys.partnered(4)).not.toEqual(
      placeKeys.list({ q: undefined, category_id: undefined }),
    )
  })

  it("exposes a base prefix that matches partnered and list keys", () => {
    expect(placeKeys.all).toEqual(["places"])
    expect(placeKeys.partnered(4)[0]).toBe(placeKeys.all[0])
    expect(placeKeys.list({})[0]).toBe(placeKeys.all[0])
  })

  it("keeps the single-place detail key distinct from every list key", () => {
    expect(placeKeys.detail("place-1")).not.toEqual(
      placeKeys.list({ q: "place-1" }),
    )
  })
})
