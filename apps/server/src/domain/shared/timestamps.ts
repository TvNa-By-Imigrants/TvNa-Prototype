// The database stores UTC in `timestamp` (without time zone) columns, and raw
// `db.execute` returns them as strings with no zone, e.g.
// "2026-12-18 09:15:13.808". `new Date` would read those as server local time.
const ZONE_LESS = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/;

export function parseDbTimestamp(value: Date | string): Date {
  if (value instanceof Date) return value;
  return new Date(value.replace(ZONE_LESS, '$1T$2Z'));
}

export function toIso(value: Date | string): string {
  return parseDbTimestamp(value).toISOString();
}
