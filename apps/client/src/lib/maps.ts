/**
 * Generates a Google Maps directions URL for a given destination.
 * Equivalent to the "Go Now" navigation link format.
 */
export function createGoogleMapsDirectionsUrl(destination: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination.trim())}`
}
