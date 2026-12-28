import { describe, expect, it } from 'vitest'
import { formatLines, formatMoney, parseLines, pickCurrency, pickText, toMinor } from './shop-format'

describe('shop-format', () => {
  it('falls back from locale to en to any value', () => {
    expect(pickText({ en: 'Engine', ko: '엔진' }, 'ko')).toBe('엔진')
    expect(pickText({ en: 'Engine' }, 'ja')).toBe('Engine')
    expect(pickText({ ko: '엔진' }, 'ja')).toBe('엔진')
    expect(pickText(null, 'en')).toBe('')
  })

  it('converts between major and minor units per currency', () => {
    expect(toMinor(49, 'USD')).toBe(4900)
    expect(toMinor(65000, 'KRW')).toBe(65000)
    expect(formatMoney(4900, 'USD', 'en')).toBe('$49.00')
    expect(formatMoney(65000, 'KRW', 'ko')).toContain('65,000')
  })

  it('prefers KRW for ko, USD otherwise, then the first currency', () => {
    expect(pickCurrency({ USD: 1, KRW: 2 }, 'ko')).toBe('KRW')
    expect(pickCurrency({ USD: 1, KRW: 2 }, 'en')).toBe('USD')
    expect(pickCurrency({ JPY: 1 }, 'en')).toBe('JPY')
  })

  it('round-trips pipe separated lines', () => {
    const rows = parseLines('M3 screw | 24 | 8mm\n\nBearing | 2', ['name', 'qty', 'spec'])
    expect(rows).toEqual([{ name: 'M3 screw', qty: '24', spec: '8mm' }, { name: 'Bearing', qty: '2', spec: '' }])
    expect(formatLines(rows, ['name', 'qty', 'spec'])).toBe('M3 screw | 24 | 8mm\nBearing | 2')
  })
})
