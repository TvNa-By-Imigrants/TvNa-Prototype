import { describe, expect, it } from "vitest"

import { feedKeys, GUEST_FEED_VIEWER_ID } from "@/features/feed"

describe("feed query keys", () => {
  it("pins the guest-viewer sentinel to the approved value", () => {
    expect(GUEST_FEED_VIEWER_ID).toBe("e6280a0b-069a-4d0a-b25f-473507ed182d")
  })

  it("scopes community posts by viewer id", () => {
    expect(feedKeys.communityPosts("user-1")).toEqual(["community-posts", "user-1"])
    expect(feedKeys.communityPosts("user-2")).toEqual(["community-posts", "user-2"])
    expect(feedKeys.communityPosts("user-1")).not.toEqual(
      feedKeys.communityPosts("user-2"),
    )
  })

  it("uses a stable guest sentinel for anonymous community viewers", () => {
    expect(feedKeys.communityPosts(null)).toEqual([
      "community-posts",
      GUEST_FEED_VIEWER_ID,
    ])
  })

  it("scopes the home feed by viewer id, using the guest sentinel for anonymous", () => {
    expect(feedKeys.homeFeed("user-1")).toEqual(["home-feed", "user-1"])
    expect(feedKeys.homeFeed("user-2")).toEqual(["home-feed", "user-2"])
    expect(feedKeys.homeFeed("user-1")).not.toEqual(feedKeys.homeFeed("user-2"))
    expect(feedKeys.homeFeed(null)).toEqual(["home-feed", GUEST_FEED_VIEWER_ID])
  })

  it("keeps the post-comments key shape, including the null form", () => {
    expect(feedKeys.postComments("post-1")).toEqual(["post-comments", "post-1"])
    expect(feedKeys.postComments(null)).toEqual(["post-comments", null])
  })

  it("scopes personal keys by user id", () => {
    expect(feedKeys.notifications("user-1")).toEqual(["notifications", "user-1"])
    expect(feedKeys.followingPosts("user-1")).toEqual([
      "following-posts",
      "user-1",
    ])
    expect(feedKeys.notifications("user-1")).not.toEqual(
      feedKeys.notifications("user-2"),
    )
    expect(feedKeys.followingPosts("user-1")).not.toEqual(
      feedKeys.followingPosts("user-2"),
    )
  })

  it("keeps community, notification, and following keys distinct", () => {
    const community = feedKeys.communityPosts("user-1")
    const notifications = feedKeys.notifications("user-1")
    const following = feedKeys.followingPosts("user-1")
    expect(community).not.toEqual(notifications)
    expect(notifications).not.toEqual(following)
    expect(following).not.toEqual(community)
  })

  it("exposes a base prefix that matches scoped community keys", () => {
    expect(feedKeys.communityPostsAll).toEqual(["community-posts"])
    const [base] = feedKeys.communityPosts("user-1")
    expect(base).toBe(feedKeys.communityPostsAll[0])
  })
})
