import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { placeKeys, usePartneredPlaces } from "@/features/places"
import { fetchPlaces } from "@/lib/places-api"
import type { PaginatedPlaces, Place } from "@repo/contracts"

vi.mock("@/lib/places-api", () => ({
  fetchPlaces: vi.fn(),
}))

const mockedFetchPlaces = vi.mocked(fetchPlaces)

function page(items: PaginatedPlaces["items"]): PaginatedPlaces {
  return { items, total: items.length, page: 1, limit: 4, totalPages: 1 }
}

function makePlace(id: string): Place {
  return {
    id,
    name: `Place ${id}`,
    area: "BKK1",
    province: "Phnom Penh",
    category: "Cafe",
    categoryId: "cafe",
    image: "/place.jpg",
    photos: [],
    is24Hours: false,
    isPartnered: true,
    tags: [],
  }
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

describe("usePartneredPlaces", () => {
  beforeEach(() => vi.clearAllMocks())

  it("requests partnered places with the given limit", async () => {
    mockedFetchPlaces.mockResolvedValue(page([]))
    const { wrapper } = setup()
    const { result } = renderHook(() => usePartneredPlaces(4), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchPlaces).toHaveBeenCalledWith({
      is_partnered: true,
      limit: 4,
    })
  })

  it("returns every item the server sends without slicing", async () => {
    const items = Array.from({ length: 5 }, (_, index) =>
      makePlace(String(index + 1)),
    )
    mockedFetchPlaces.mockResolvedValue(page(items))
    const { wrapper } = setup()
    const { result } = renderHook(() => usePartneredPlaces(4), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.items).toHaveLength(5)
  })

  it("stores results under the partnered key", async () => {
    mockedFetchPlaces.mockResolvedValue(page([]))
    const { queryClient, wrapper } = setup()

    renderHook(() => usePartneredPlaces(4), { wrapper })

    await waitFor(() => expect(mockedFetchPlaces).toHaveBeenCalledTimes(1))
    expect(queryClient.getQueryData(placeKeys.partnered(4))).toBeDefined()
  })
})
