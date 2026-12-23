import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { placeKeys, usePlaces } from "@/features/places"
import { fetchPlaces } from "@/lib/places-api"
import type { PaginatedPlaces } from "@repo/contracts"

vi.mock("@/lib/places-api", () => ({
  fetchPlaces: vi.fn(),
}))

const mockedFetchPlaces = vi.mocked(fetchPlaces)

function page(page: number, totalPages: number): PaginatedPlaces {
  return { items: [], total: 0, page, limit: 8, totalPages }
}

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { queryClient, wrapper }
}

describe("usePlaces", () => {
  beforeEach(() => vi.clearAllMocks())

  it("fetches page 1 with limit 8 and no filters", async () => {
    mockedFetchPlaces.mockResolvedValue(page(1, 1))
    const { wrapper } = setup()
    const { result } = renderHook(() => usePlaces({}), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchPlaces).toHaveBeenCalledWith({
      q: undefined,
      category_id: undefined,
      page: 1,
      limit: 8,
    })
  })

  it("fetches the next page while another page remains", async () => {
    mockedFetchPlaces
      .mockResolvedValueOnce(page(1, 2))
      .mockResolvedValueOnce(page(2, 2))
    const { wrapper } = setup()
    const { result } = renderHook(() => usePlaces({}), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.hasNextPage).toBe(true)

    await act(async () => {
      await result.current.fetchNextPage()
    })

    await waitFor(() => expect(mockedFetchPlaces).toHaveBeenCalledTimes(2))
    expect(mockedFetchPlaces).toHaveBeenLastCalledWith({
      q: undefined,
      category_id: undefined,
      page: 2,
      limit: 8,
    })
    expect(result.current.hasNextPage).toBe(false)
  })

  it("passes the search query and category to the request", async () => {
    mockedFetchPlaces.mockResolvedValue(page(1, 1))
    const { wrapper } = setup()
    renderHook(() => usePlaces({ q: "Tatsuya", category_id: "cafe" }), {
      wrapper,
    })

    await waitFor(() => expect(mockedFetchPlaces).toHaveBeenCalledTimes(1))
    expect(mockedFetchPlaces).toHaveBeenCalledWith({
      q: "Tatsuya",
      category_id: "cafe",
      page: 1,
      limit: 8,
    })
  })

  it("stores results under the list key for the active filters", async () => {
    mockedFetchPlaces.mockResolvedValue(page(1, 1))
    const { queryClient, wrapper } = setup()

    renderHook(() => usePlaces({ q: "Tatsuya", category_id: "cafe" }), {
      wrapper,
    })

    await waitFor(() => expect(mockedFetchPlaces).toHaveBeenCalledTimes(1))
    expect(
      queryClient.getQueryData(
        placeKeys.list({ q: "Tatsuya", category_id: "cafe" }),
      ),
    ).toBeDefined()
    expect(queryClient.getQueryData(placeKeys.list({}))).toBeUndefined()
  })
})
