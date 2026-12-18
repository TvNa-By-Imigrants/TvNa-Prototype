import { describe, expect, it } from "vitest"
import { translate } from "@/i18n"

describe("D38 labels", () => {
  it.each([
    ["nav.primaryLabel", "Primary"],
    ["nav.mobileLabel", "Mobile"],
    ["placeDetail.navLabel", "Place navigation"],
    ["placeDetail.selectPhoto", "Select photo {index}"],
    ["placeDetail.photoAlt", "{name} - photo {index}"],
    ["placeDetail.thumbnailAlt", "Thumbnail {index}"],
  ] as const)("keeps %s in English and translates it to Khmer", (key, en) => {
    expect(translate("en", key)).toBe(en)
    expect(translate("km", key)).toMatch(/\p{Script=Khmer}/u)
  })
})
