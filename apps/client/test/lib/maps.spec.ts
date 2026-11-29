import { describe, expect, it } from "vitest"
import { createGoogleMapsDirectionsUrl } from "@/lib/maps"

describe("createGoogleMapsDirectionsUrl", () => {
  it("creates Google Maps directions URL from a location query", () => {
    const url = createGoogleMapsDirectionsUrl("CADT, Chroy Changvar")
    expect(url).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=CADT%2C%20Chroy%20Changvar",
    )
  })

  it("trims whitespace from destination", () => {
    const url = createGoogleMapsDirectionsUrl("  Russian Market (TTP)  ")
    expect(url).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=Russian%20Market%20(TTP)",
    )
  })

  it("safely encodes Unicode / Khmer characters", () => {
    const url = createGoogleMapsDirectionsUrl("សៀមរាប")
    expect(url).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=%E1%9E%9F%E1%9F%80%E1%9E%98%E1%9E%9A%E1%9E%B6%E1%9E%94",
    )
  })
})
