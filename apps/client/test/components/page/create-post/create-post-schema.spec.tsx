import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { SessionUser } from "@repo/contracts"
import { describe, expect, it, vi } from "vitest"

import { CreatePostDialog } from "@/components/page/create-post"
import { LanguageProvider } from "@/i18n"
import { appEn } from "@/i18n/app-en"
import { createPost } from "@/lib/posts-api"
import { createPostFormSchema } from "@/lib/validations/post"

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock("@/lib/posts-api", () => ({ createPost: vi.fn() }))
vi.mock("@/lib/validations/post", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/validations/post")>()
  return { ...actual, createPostFormSchema: vi.fn(actual.createPostFormSchema) }
})

describe("CreatePostDialog validation schema (D25)", () => {
  it("is built once across typing and submitting", async () => {
    localStorage.setItem("tvna-language", "en")
    vi.mocked(createPost).mockResolvedValue({ id: "p" } as never)
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LanguageProvider>
          <CreatePostDialog
            open
            onOpenChange={() => {}}
            user={{ id: "u1", name: "Dara", permissions: [] } as unknown as SessionUser}
          />
        </LanguageProvider>
      </QueryClientProvider>,
    )

    await user.type(screen.getByLabelText(appEn.createPost.bodyLabel), "  Hi  ")
    await user.click(screen.getByRole("button", { name: appEn.createPost.submit }))

    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({ body: "Hi" }))
    expect(createPostFormSchema).toHaveBeenCalledTimes(1)
  })
})
