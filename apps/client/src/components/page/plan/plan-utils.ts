import type { Plan } from "@repo/contracts"

import type { PlanStopItem } from "@/lib/plan-context"

/**
 * Builds the Google Maps link for a list of plan stops. Stops without both
 * `lat` and `lng` are omitted. A route goes from the first located stop to the
 * last, through those between in list order. A single located stop opens its
 * saved Google Maps link, or directions to it when it has none.
 */
export function directionsUrl(stops: PlanStopItem[]): string | null {
  const located = stops.filter(
    (stop) => stop.lat != null && stop.lng != null,
  )
  if (located.length === 0) return null
  if (located.length === 1 && located[0]!.googleMapsUrl) {
    return located[0]!.googleMapsUrl
  }

  const points = located.map((stop) => `${stop.lat},${stop.lng}`)
  const origin =
    points.length > 1 ? `&origin=${encodeURIComponent(points[0]!)}` : ""
  const destination = `&destination=${encodeURIComponent(points.at(-1)!)}`
  const between = points.slice(1, -1).join("|")
  const waypoints = between ? `&waypoints=${encodeURIComponent(between)}` : ""

  return `https://www.google.com/maps/dir/?api=1${origin}${destination}${waypoints}&travelmode=driving`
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
      googleMapsUrl: item.googleMapsUrl,
      startTime: item.startTime ?? undefined,
      endTime: item.endTime ?? undefined,
      tags: item.tags,
    }))
}
