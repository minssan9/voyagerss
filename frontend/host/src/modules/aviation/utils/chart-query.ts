export function decodeChartQueryName(raw: unknown): string {
  if (raw == null || raw === '') return ''
  const s = String(raw)
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '))
  } catch {
    return s.replace(/\+/g, ' ')
  }
}