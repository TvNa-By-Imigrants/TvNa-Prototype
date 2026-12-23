const oneDecimal = (value: number) =>
  value % 1 === 0 ? value.toFixed(0) : value.toFixed(1)

export function formatCount(count: number): string {
  // From 999,950 the thousands form would round up to "1000.0k".
  if (count >= 999_950) return `${oneDecimal(count / 1_000_000)}M`
  if (count >= 1000) return `${oneDecimal(count / 1000)}k`
  return String(count)
}
