import { describe, expect, it } from "vitest"
import { ERROR_CODES } from "@repo/contracts"
import { translate } from "@/i18n"
import { ApiRequestError } from "@/lib/api"
import { errorMessageKey } from "@/lib/error-message"

describe("errorMessageKey", () => {
  it.each(Object.values(ERROR_CODES))("has en and km text for %s", (code) => {
    const key = errorMessageKey(new ApiRequestError("server text", code, 400))

    expect(key).not.toBeNull()
    const en = translate("en", key!)
    const km = translate("km", key!)
    expect(en).not.toBe(key)
    expect(km).not.toBe(key)
    // `translate` falls back to English when a Khmer entry is missing.
    expect(km).not.toBe(en)
  })

  it.each(["SOMETHING_NEW", "toString", undefined])(
    "returns null for the unknown code %s",
    (code) => {
      expect(
        errorMessageKey(new ApiRequestError("server text", code, 400)),
      ).toBeNull()
    },
  )

  it("returns null for errors that did not come from the API", () => {
    expect(errorMessageKey(new Error("boom"))).toBeNull()
    expect(errorMessageKey({ code: "FORBIDDEN" })).toBeNull()
    expect(errorMessageKey(null)).toBeNull()
  })
})
