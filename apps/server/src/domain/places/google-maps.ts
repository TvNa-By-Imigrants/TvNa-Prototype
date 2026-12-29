// Pure rules for the Google Maps links stored on places.

// Each allowed host, with whether its path must be under /maps.
const MAPS_HOSTS = new Map([
  ['www.google.com', true],
  ['google.com', true],
  ['maps.google.com', false],
  ['maps.app.goo.gl', false],
  ['goo.gl', true],
]);

/** The link if it is an https Google Maps link, otherwise null. */
export function toGoogleMapsUrl(value: string | null | undefined): string | null {
  const url = value ? URL.parse(value) : null;
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port) return null;

  const needsMapsPath = MAPS_HOSTS.get(url.hostname);
  if (needsMapsPath === undefined) return null;
  if (needsMapsPath && url.pathname !== '/maps' && !url.pathname.startsWith('/maps/')) return null;

  return url.href;
}
