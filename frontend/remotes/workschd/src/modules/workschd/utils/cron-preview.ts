export interface CronPreset {
  expression: string
  labelKey: string
}

export const SCRAPER_CRON_PRESETS: CronPreset[] = [
  { expression: '*/10 * * * *', labelKey: 'moduleSettings.cronPresets.every10m' },
  { expression: '*/30 * * * *', labelKey: 'moduleSettings.cronPresets.every30m' },
  { expression: '0 * * * *', labelKey: 'moduleSettings.cronPresets.hourly' },
  { expression: '0 */6 * * *', labelKey: 'moduleSettings.cronPresets.every6h' },
  { expression: '0 8 * * *', labelKey: 'moduleSettings.cronPresets.daily8am' },
]

function matchesCronField(expr: string, value: number): boolean {
  const part = expr.trim()
  if (part === '*') return true
  if (part.startsWith('*/')) {
    const step = Number(part.slice(2))
    return Number.isInteger(step) && step > 0 && value % step === 0
  }
  const tokens = part.split(',')
  return tokens.some((token) => {
    const trimmed = token.trim()
    if (trimmed.includes('-')) {
      const [startStr, endStr] = trimmed.split('-')
      const start = Number(startStr)
      const end = Number(endStr)
      return Number.isInteger(start) && Number.isInteger(end) && value >= start && value <= end
    }
    const num = Number(trimmed)
    return Number.isInteger(num) && num === value
  })
}

/**
 * Computes the next matching execution Date for a standard 5-field cron expression
 * (`minute hour dayOfMonth month dayOfWeek`). Returns null if the expression is invalid.
 */
export function getNextCronRun(expression: string, fromDate: Date = new Date()): Date | null {
  const fields = (expression || '').trim().split(/\s+/)
  if (fields.length !== 5) return null
  const [minExpr, hourExpr, domExpr, monthExpr, dowExpr] = fields

  const candidate = new Date(fromDate.getTime())
  candidate.setSeconds(0, 0)
  candidate.setMinutes(candidate.getMinutes() + 1)

  // Search up to 8 days ahead (11,520 minutes)
  for (let i = 0; i < 11520; i += 1) {
    const min = candidate.getMinutes()
    const hour = candidate.getHours()
    const dom = candidate.getDate()
    const month = candidate.getMonth() + 1
    const dow = candidate.getDay()

    if (
      matchesCronField(minExpr, min)
      && matchesCronField(hourExpr, hour)
      && matchesCronField(domExpr, dom)
      && matchesCronField(monthExpr, month)
      && matchesCronField(dowExpr, dow)
    ) {
      return candidate
    }
    candidate.setMinutes(candidate.getMinutes() + 1)
  }
  return null
}
