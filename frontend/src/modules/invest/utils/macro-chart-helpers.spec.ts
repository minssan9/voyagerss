import { describe, expect, it } from 'vitest'
import type { IndicatorSeries } from '../api/api-invest'
import {
  compactIndicatorName,
  computeCurrentExtremes,
  computeExtremeBadgeLayout,
  formatExtremeLabel,
  formatExtremeListNames,
  getSeriesVisualStyle,
  groupIndicatorsByCategory,
  hexToRgba,
  resolveSeriesColor,
  sortTooltipItemsByPercentile,
  type ExtremeLabelTemplates,
} from './macro-chart-helpers'

function makeSeries(
  overrides: Partial<IndicatorSeries> & { code: string; name: string; category: string },
): IndicatorSeries {
  return {
    id: 1,
    nameEn: null,
    frequency: 'DAILY',
    unit: 'pt',
    color: '#2563EB',
    latestValue: 100,
    latestDate: '2026-04-01',
    latestPercentile: 50,
    minValue: 10,
    maxValue: 200,
    points: [],
    ...overrides,
  }
}

const koTemplates: ExtremeLabelTemplates = {
  maxPrefix: '최대',
  minPrefix: '최소',
  singlePrefix: '현재',
  othersSuffix: (n) => `외 ${n}`,
}

const enTemplates: ExtremeLabelTemplates = {
  maxPrefix: 'MAX',
  minPrefix: 'MIN',
  singlePrefix: 'NOW',
  othersSuffix: (n) => `+${n}`,
}

describe('macro-chart-helpers', () => {
  describe('groupIndicatorsByCategory', () => {
    it('groups indicators in canonical category order (COMMODITY, MONEY_SUPPLY, EQUITY_INDEX) and appends dynamic categories', () => {
      const items = [
        { code: 'KOSPI', category: 'EQUITY_INDEX' },
        { code: 'GOLD', category: 'COMMODITY' },
        { code: 'BOND_10Y', category: 'RATES' },
        { code: 'KR_M2', category: 'MONEY_SUPPLY' },
        { code: 'SILVER', category: 'COMMODITY' },
        { code: 'SP500', category: 'EQUITY_INDEX' },
        { code: 'US_M2', category: 'MONEY_SUPPLY' },
        { code: 'MY_CUSTOM', category: 'CUSTOM' },
        { code: 'FX_USDKRW', category: 'FX' },
      ]

      const groups = groupIndicatorsByCategory(items)
      expect(groups.map((g) => g.category)).toEqual([
        'COMMODITY',
        'MONEY_SUPPLY',
        'EQUITY_INDEX',
        'CUSTOM',
        'FX',
        'RATES',
      ])
      expect(groups[0].items.map((i) => i.code)).toEqual(['GOLD', 'SILVER'])
      expect(groups[1].items.map((i) => i.code)).toEqual(['KR_M2', 'US_M2'])
      expect(groups[2].items.map((i) => i.code)).toEqual(['KOSPI', 'SP500'])
    })

    it('returns an empty array when no items are provided', () => {
      expect(groupIndicatorsByCategory([])).toEqual([])
    })
  })

  describe('visual styles & high-contrast palette', () => {
    it('assigns distinct high-contrast colors for all 8 default indicators in both light and dark modes', () => {
      const codes = ['GOLD', 'SILVER', 'COPPER', 'KR_M2', 'US_M2', 'KOSPI', 'SP500', 'NIKKEI225']
      const lightColors = codes.map((c) => resolveSeriesColor(c, undefined, false))
      const darkColors = codes.map((c) => resolveSeriesColor(c, undefined, true))

      expect(new Set(lightColors).size).toBe(8)
      expect(new Set(darkColors).size).toBe(8)
      // KR_M2 and US_M2 should be clearly distinct
      expect(resolveSeriesColor('KR_M2', '#0EA5E9', false)).not.toBe(
        resolveSeriesColor('US_M2', '#2563EB', false),
      )
    })

    it('respects explicit custom color overrides while upgrading seeded default hexes', () => {
      // Seed default '#F59E0B' for GOLD is upgraded to light high-contrast '#D97706'
      expect(resolveSeriesColor('GOLD', '#F59E0B', false)).toBe('#D97706')
      // Admin-customized color is preserved verbatim
      expect(resolveSeriesColor('GOLD', '#123456', false)).toBe('#123456')
    })

    it('assigns distinct line styles per category', () => {
      const equity = getSeriesVisualStyle({ code: 'KOSPI', category: 'EQUITY_INDEX' })
      const commodity = getSeriesVisualStyle({ code: 'GOLD', category: 'COMMODITY' })
      const money = getSeriesVisualStyle({ code: 'KR_M2', category: 'MONEY_SUPPLY' })

      expect(equity.pattern).toBe('solid')
      expect(equity.borderDash).toEqual([])

      expect(commodity.pattern).toBe('dashed')
      expect(commodity.borderDash.length).toBeGreaterThan(0)

      expect(money.pattern).toBe('dotted')
      expect(money.borderDash).not.toEqual(commodity.borderDash)
    })

    it('converts 3-digit and 6-digit hex colors to rgba safely', () => {
      expect(hexToRgba('#E11D48', 0.2)).toBe('rgba(225, 29, 72, 0.2)')
      expect(hexToRgba('#0f0', 0.5)).toBe('rgba(0, 255, 0, 0.5)')
    })
  })

  describe('computeCurrentExtremes', () => {
    it('identifies tied MAX indicators (KR_M2 and US_M2 at 100%) and single MIN indicator (GOLD at 1.6%)', () => {
      const series = [
        makeSeries({
          code: 'GOLD',
          name: '금 (Gold)',
          nameEn: 'Gold Futures',
          category: 'COMMODITY',
          points: [
            { date: '2026-04-01', percentile: 40, rawValue: 2900, observedDate: '2026-04-01', isCarriedForward: false },
            { date: '2026-04-02', percentile: 1.6, rawValue: 2700, observedDate: '2026-04-02', isCarriedForward: false },
          ],
        }),
        makeSeries({
          code: 'KR_M2',
          name: '한국 통화량 (KR M2)',
          nameEn: 'Korea M2 Money Supply',
          category: 'MONEY_SUPPLY',
          points: [
            { date: '2026-04-01', percentile: 98, rawValue: 4100, observedDate: '2026-03-01', isCarriedForward: true },
            { date: '2026-04-02', percentile: 100, rawValue: 4150, observedDate: '2026-03-01', isCarriedForward: true },
          ],
        }),
        makeSeries({
          code: 'US_M2',
          name: '미국 통화량 (US M2)',
          nameEn: 'US M2 Money Supply',
          category: 'MONEY_SUPPLY',
          points: [
            { date: '2026-04-01', percentile: 99, rawValue: 21500, observedDate: '2026-03-01', isCarriedForward: true },
            { date: '2026-04-02', percentile: 100, rawValue: 21600, observedDate: '2026-03-01', isCarriedForward: true },
          ],
        }),
        makeSeries({
          code: 'SP500',
          name: '미국 주가지수 (S&P 500)',
          nameEn: 'S&P 500 Index',
          category: 'EQUITY_INDEX',
          points: [
            { date: '2026-04-01', percentile: 65, rawValue: 5900, observedDate: '2026-04-01', isCarriedForward: false },
            { date: '2026-04-02', percentile: 72.4, rawValue: 5950, observedDate: '2026-04-02', isCarriedForward: false },
          ],
        }),
      ]

      const extremes = computeCurrentExtremes(series)
      expect(extremes.isSingleOrAllTied).toBe(false)
      expect(extremes.max?.value).toBe(100)
      expect(extremes.max?.items.map((i) => i.series.code)).toEqual(['KR_M2', 'US_M2'])
      expect(extremes.min?.value).toBe(1.6)
      expect(extremes.min?.items.map((i) => i.series.code)).toEqual(['GOLD'])

      expect(formatExtremeLabel('max', extremes.max!, koTemplates, 'ko')).toBe(
        '최대 · 한국 통화량 외 1 (100.0%)',
      )
      expect(formatExtremeLabel('min', extremes.min!, koTemplates, 'ko')).toBe(
        '최소 · 금 (1.6%)',
      )
      expect(formatExtremeLabel('max', extremes.max!, enTemplates, 'en')).toBe(
        'MAX · Korea M2 Money Supply +1 (100.0%)',
      )
      expect(formatExtremeListNames(extremes.max!, 'ko')).toBe('한국 통화량, 미국 통화량')
    })

    it('falls back to the last non-null percentile when trailing dates are null', () => {
      const series = [
        makeSeries({
          code: 'GOLD',
          name: '금 (Gold)',
          category: 'COMMODITY',
          points: [
            { date: '2026-04-01', percentile: 88.5, rawValue: 3000, observedDate: '2026-04-01', isCarriedForward: false },
            { date: '2026-04-02', percentile: null, rawValue: null, observedDate: null, isCarriedForward: false },
          ],
        }),
        makeSeries({
          code: 'SILVER',
          name: '은 (Silver)',
          category: 'COMMODITY',
          points: [
            { date: '2026-04-01', percentile: 22.0, rawValue: 31, observedDate: '2026-04-01', isCarriedForward: false },
            { date: '2026-04-02', percentile: 20.0, rawValue: 30.5, observedDate: '2026-04-02', isCarriedForward: false },
          ],
        }),
      ]

      const extremes = computeCurrentExtremes(series)
      expect(extremes.max?.anchor.series.code).toBe('GOLD')
      expect(extremes.max?.anchor.dataIndex).toBe(0)
      expect(extremes.max?.value).toBe(88.5)
      expect(extremes.min?.anchor.series.code).toBe('SILVER')
      expect(extremes.min?.anchor.dataIndex).toBe(1)
    })

    it('marks isSingleOrAllTied when only one indicator is visible or all indicators share the same percentile', () => {
      const single = computeCurrentExtremes([
        makeSeries({
          code: 'KOSPI',
          name: '한국 주가지수 (KOSPI)',
          category: 'EQUITY_INDEX',
          points: [
            { date: '2026-04-01', percentile: 61.3, rawValue: 2600, observedDate: '2026-04-01', isCarriedForward: false },
          ],
        }),
      ])
      expect(single.isSingleOrAllTied).toBe(true)
      expect(single.max?.value).toBe(61.3)
      expect(formatExtremeLabel('single', single.max!, koTemplates, 'ko')).toBe(
        '현재 · 한국 주가지수 (61.3%)',
      )

      const empty = computeCurrentExtremes([])
      expect(empty.max).toBeNull()
      expect(empty.min).toBeNull()
      expect(empty.isSingleOrAllTied).toBe(false)
    })
  })

  describe('computeExtremeBadgeLayout', () => {
    const chartArea = { left: 40, right: 640, top: 20, bottom: 420 }

    it('clamps badges cleanly inside chart bounds at 100% top edge and 0% bottom edge', () => {
      const layout = computeExtremeBadgeLayout(
        [
          { key: 'max', anchorX: 640, anchorY: 20, width: 190, height: 26 },
          { key: 'min', anchorX: 640, anchorY: 420, width: 150, height: 26 },
        ],
        chartArea,
      )

      const maxBox = layout.find((b) => b.key === 'max')!
      const minBox = layout.find((b) => b.key === 'min')!

      // Neither badge overflows top, bottom, left, or right of chartArea
      expect(maxBox.boxY).toBeGreaterThanOrEqual(chartArea.top)
      expect(maxBox.boxX + maxBox.width).toBeLessThanOrEqual(chartArea.right)
      expect(maxBox.boxX).toBeGreaterThanOrEqual(chartArea.left)

      expect(minBox.boxY + minBox.height).toBeLessThanOrEqual(chartArea.bottom)
      expect(minBox.boxX + minBox.width).toBeLessThanOrEqual(chartArea.right)
    })

    it('separates MAX and MIN badges vertically without overlap when their anchor points are very close', () => {
      const layout = computeExtremeBadgeLayout(
        [
          { key: 'max', anchorX: 640, anchorY: 200, width: 180, height: 26 },
          { key: 'min', anchorX: 640, anchorY: 204, width: 170, height: 26 },
        ],
        chartArea,
        { minVerticalGap: 8 },
      )

      const maxBox = layout.find((b) => b.key === 'max')!
      const minBox = layout.find((b) => b.key === 'min')!

      expect(minBox.boxY - (maxBox.boxY + maxBox.height)).toBeGreaterThanOrEqual(7.9)
    })

    it('keeps close badges separated and inside top edge when both are near 100%', () => {
      const layout = computeExtremeBadgeLayout(
        [
          { key: 'max', anchorX: 640, anchorY: 20, width: 180, height: 26 },
          { key: 'min', anchorX: 640, anchorY: 24, width: 170, height: 26 },
        ],
        chartArea,
        { minVerticalGap: 8 },
      )

      const maxBox = layout.find((b) => b.key === 'max')!
      const minBox = layout.find((b) => b.key === 'min')!

      expect(maxBox.boxY).toBeGreaterThanOrEqual(chartArea.top)
      expect(minBox.boxY - (maxBox.boxY + maxBox.height)).toBeGreaterThanOrEqual(7.9)
    })

    it('flips badge to the right when anchor is near the left edge (single-date chart)', () => {
      const layout = computeExtremeBadgeLayout(
        [{ key: 'single', anchorX: 44, anchorY: 200, width: 160, height: 26 }],
        chartArea,
      )

      expect(layout[0].side).toBe('right')
      expect(layout[0].boxX).toBeGreaterThan(44)
      expect(layout[0].boxX + layout[0].width).toBeLessThanOrEqual(chartArea.right)
    })
  })

  describe('sortTooltipItemsByPercentile & compactIndicatorName', () => {
    it('sorts tooltip entries descending by percentile and places null values last', () => {
      const sorted = sortTooltipItemsByPercentile([
        { datasetIndex: 0, parsedY: 12.5 },
        { datasetIndex: 1, parsedY: null },
        { datasetIndex: 2, parsedY: 100 },
        { datasetIndex: 3, parsedY: 64.2 },
        { datasetIndex: 4, parsedY: 100 },
      ])

      expect(sorted.map((s) => s.datasetIndex)).toEqual([2, 4, 3, 0, 1])
    })

    it('strips parenthetical suffixes cleanly for compact names', () => {
      expect(compactIndicatorName({ name: '금 (Gold)', nameEn: 'Gold Futures' }, 'ko')).toBe('금')
      expect(compactIndicatorName({ name: '금 (Gold)', nameEn: 'Gold Futures' }, 'en')).toBe(
        'Gold Futures',
      )
    })
  })
})
