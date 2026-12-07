import { describe, expect, it } from "vitest"

import { profileKeys } from "@/features/profile"

describe("profileKeys", () => {
  it("keys a public profile by handle", () => {
    expect(profileKeys.byHandle("dara")).toEqual(["user-profile", "dara"])
    expect(profileKeys.byHandle("sophea")).toEqual(["user-profile", "sophea"])
  })

  it("distinguishes handles from one another", () => {
    expect(profileKeys.byHandle("dara")).not.toEqual(profileKeys.byHandle("sophea"))
  })
})
