export type LocaleText = Record<string, string> | null | undefined

/** 현재 locale → en → 첫 번째 값 순으로 폴백 */
export function pickText(text: LocaleText, locale: string): string {
  if (!text) return ''
  return text[locale] || text.en || Object.values(text).find(Boolean) || ''
}

const MINOR_UNITS: Record<string, number> = { KRW: 0, JPY: 0 }

/** 최소 통화 단위 정수 → 통화 표기. KRW/JPY 는 소수 없음, 그 외는 2자리 */
export function formatMoney(amount: number, currency: string, locale: string): string {
  const digits = MINOR_UNITS[currency] ?? 2
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount / 10 ** digits)
}

export function toMinor(major: number, currency: string): number {
  return Math.round(major * 10 ** (MINOR_UNITS[currency] ?? 2))
}

/** 로케일에 맞는 통화: ko → KRW(있으면), 그 외 USD(있으면), 없으면 첫 통화 */
export function pickCurrency(prices: Record<string, number>, locale: string): string {
  const want = locale === 'ko' ? 'KRW' : 'USD'
  return prices[want] != null ? want : prices.USD != null ? 'USD' : Object.keys(prices)[0]
}

/** "a | b | c" 한 줄 = 한 항목. 빈 줄 무시 */
export function parseLines(text: string, keys: string[]): Record<string, string>[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const parts = l.split('|').map((p) => p.trim())
      return Object.fromEntries(keys.map((k, i) => [k, parts[i] ?? '']))
    })
}

export function formatLines(rows: Record<string, unknown>[] | null | undefined, keys: string[]): string {
  return (rows ?? []).map((r) => keys.map((k) => String(r[k] ?? '')).join(' | ').replace(/( \| )+$/, '')).join('\n')
}
