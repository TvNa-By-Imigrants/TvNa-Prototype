import type { Place } from "@repo/contracts"

export function isOpen24Hours(place: Pick<Place, "is24Hours" | "hours">): boolean {
  return place.is24Hours === true || place.hours?.toLowerCase() === "24 hours"
}
