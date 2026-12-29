// Which links are Google Maps links. The server applies this to stored links, and the client to
// links it reads back from localStorage.

// Each allowed host, with whether its path must be under /maps.
const MAPS_HOSTS = new Map([
  ['www.google.com', true],
  ['google.com', true],
  ['maps.google.com', false],
  ['maps.app.goo.gl', false],
  ['goo.gl', true],
]);

/** The link if it is an https Google Maps link, otherwise null. */
export function toGoogleMapsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;

    const needsMapsPath = MAPS_HOSTS.get(url.hostname);
    if (needsMapsPath === undefined) return null;
    if (needsMapsPath && url.pathname !== '/maps' && !url.pathname.startsWith('/maps/')) return null;
    // maps.google.com/url?q=... redirects to any site. Only that host is decoded, because a valid
    // place path may hold escapes that are not UTF-8.
    if (url.hostname === 'maps.google.com' && /^\/+url(\/|$)/i.test(decodeURIComponent(url.pathname))) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}
