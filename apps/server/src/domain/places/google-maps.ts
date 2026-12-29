import { toGoogleMapsUrl } from '@repo/contracts';

// Pure rules for the Google Maps links stored on places.

export { toGoogleMapsUrl };

// The place's own pin. `@lat,lng` is only the centre of the view, so it is never used.
const PIN = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g;

/** The pinned coordinates in a Google Maps link, or null when it has none that are valid. */
export function pinFromGoogleMapsUrl(
  value: string | null | undefined,
): { lat: number; lng: number } | null {
  const link = toGoogleMapsUrl(value);
  // A link can repeat the pin; the last one is taken.
  const match = link ? [...new URL(link).pathname.matchAll(PIN)].at(-1) : undefined;
  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
