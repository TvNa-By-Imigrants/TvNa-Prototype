import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { placeKeys, usePlace } from "@/features/places"
import { fetchPlaceById } from "@/lib/places-api"
import type { Place } from "@repo/contracts"

vi.mock("@/lib/places-api", () => ({
  fetchPlaceById: vi.fn(),
}))

const mockedFetchPlaceById = vi.mocked(fetchPlaceById)

const place: Place = {
  id: "place-1",
  name: "Tatsuya Bookstore Cafe",
  area: "BKK1",
  province: "Phnom Penh",
  category: "Bookstore Cafe",
  categoryId: "cafe",
  image: "/place.jpg",
  photos: [],
  is24Hours: false,
  isPartnered: true,
  tags: [],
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

describe("usePlace", () => {
  beforeEach(() => vi.clearAllMocks())

  it("fetches the place for the given id", async () => {
    mockedFetchPlaceById.mockResolvedValue(place)
    const { wrapper } = setup()
    const { result } = renderHook(() => usePlace("place-1"), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedFetchPlaceById).toHaveBeenCalledWith("place-1")
    expect(result.current.data).toEqual(place)
  })

  it("stays disabled and makes no request without an id", () => {
    const { wrapper } = setup()
    const { result } = renderHook(() => usePlace(undefined), { wrapper })

    expect(result.current.fetchStatus).toBe("idle")
    expect(mockedFetchPlaceById).not.toHaveBeenCalled()
  })

  it("stores the place under its detail key", async () => {
    mockedFetchPlaceById.mockResolvedValue(place)
    const { queryClient, wrapper } = setup()

    renderHook(() => usePlace("place-1"), { wrapper })

    await waitFor(() => expect(mockedFetchPlaceById).toHaveBeenCalledTimes(1))
    expect(queryClient.getQueryData(placeKeys.detail("place-1"))).toEqual(place)
  })
})
