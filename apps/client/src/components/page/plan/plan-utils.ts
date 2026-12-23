import type { Plan } from "@repo/contracts"

import type { PlanStopItem } from "@/lib/plan-context"

/**
 * Builds the Google Maps directions URL for a list of plan stops. Stops
 * without both `lat` and `lng` are omitted. The first located stop is the
 * destination; the rest become waypoints in their list order.
 */
export function directionsUrl(stops: PlanStopItem[]): string | null {
  const located = stops.filter(
    (stop) => stop.lat != null && stop.lng != null,
  )
  if (located.length === 0) return null

  const destination = `${located[0]!.lat},${located[0]!.lng}`
  const waypoints = located
    .slice(1)
    .map((stop) => `${stop.lat},${stop.lng}`)
    .join("|")

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}&travelmode=driving`
}

/**
 * Maps a saved {@link Plan} back into the timeline item shape used by the
 * plan context, sorted by `order` ascending. Null times become `undefined`
 * and the input plan is not mutated.
 */
export function stopsFromPlan(plan: Plan): PlanStopItem[] {
  return [...plan.items]
    .sort((left, right) => left.order - right.order)
    .map((item) => ({
      placeId: item.placeId,
      name: item.placeName,
      nameKm: item.nameKm,
      area: item.area,
      image: item.image,
      lat: item.lat,
      lng: item.lng,
      startTime: item.startTime ?? undefined,
      endTime: item.endTime ?? undefined,
      tags: item.tags,
    }))
}
