import { describe, expect, it } from "vitest"
import { formatCount } from "@/lib/format-count"

describe("formatCount", () => {
  it.each([
    [999, "999"],
    [1000, "1k"],
    [1250, "1.3k"],
    [999_949, "999.9k"],
    [999_950, "1.0M"],
    [1_000_000, "1M"],
    [1_200_000, "1.2M"],
  ])("formats %i as %s", (count, text) => {
    expect(formatCount(count)).toBe(text)
  })
})
