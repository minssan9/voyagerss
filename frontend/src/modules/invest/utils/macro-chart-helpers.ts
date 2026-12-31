import type { DailySeriesPoint, IndicatorSeries } from '../api/api-invest'

export type LinePattern = 'solid' | 'dashed' | 'dotted' | 'dashdot'

export interface CategoryVisualMeta {
  category: string
  order: number
  pattern: LinePattern
  borderDash: number[]
  svgDashArray: string
  strokeWidth: number
  icon: string
  accentLight: string
  accentDark: string
}

export interface SeriesPaletteEntry {
  light: string
  dark: string
  seedColor: string
}

export interface SeriesVisualStyle {
  color: string
  borderDash: number[]
  svgDashArray: string
  pattern: LinePattern
  strokeWidth: number
  icon: string
  categoryMeta: CategoryVisualMeta
}

export interface CategoryGroup<T> {
  category: string
  items: T[]
  meta: CategoryVisualMeta
}

export interface SeriesLatestPoint {
  series: IndicatorSeries
  datasetIndex: number
  dataIndex: number
  date: string
  percentile: number
  rawValue: number | null
  observedDate: string | null
  isCarriedForward: boolean
}

export interface ExtremeGroup {
  value: number
  items: SeriesLatestPoint[]
  anchor: SeriesLatestPoint
}

export interface CurrentExtremesResult {
  max: ExtremeGroup | null
  min: ExtremeGroup | null
  isSingleOrAllTied: boolean
}

export interface ExtremeLabelTemplates {
  maxPrefix: string
  minPrefix: string
  singlePrefix: string
  othersSuffix: (extraCount: number) => string
}

export interface BadgeBoxInput {
  key: 'max' | 'min' | 'single'
  anchorX: number
  anchorY: number
  width: number
  height: number
}

export interface BadgePlacement {
  key: 'max' | 'min' | 'single'
  anchorX: number
  anchorY: number
  boxX: number
  boxY: number
  width: number
  height: number
  side: 'left' | 'right'
  needsLeader: boolean
}

export interface ChartAreaBounds {
  left: number
  right: number
  top: number
  bottom: number
}

export interface TooltipSortItem {
  datasetIndex: number
  parsedY: number | null | undefined
}

const EPSILON = 1e-4

export const CATEGORY_VISUAL_MAP: Record<string, CategoryVisualMeta> = {
  COMMODITY: {
    category: 'COMMODITY',
    order: 10,
    pattern: 'dashed',
    borderDash: [8, 4],
    svgDashArray: '6 3',
    strokeWidth: 2.3,
    icon: 'layers',
    accentLight: '#d97706',
    accentDark: '#fbbf24',
  },
  MONEY_SUPPLY: {
    category: 'MONEY_SUPPLY',
    order: 20,
    pattern: 'dotted',
    borderDash: [3, 4],
    svgDashArray: '2.5 3',
    strokeWidth: 2.4,
    icon: 'account_balance',
    accentLight: '#0284c7',
    accentDark: '#38bdf8',
  },
  EQUITY_INDEX: {
    category: 'EQUITY_INDEX',
    order: 30,
    pattern: 'solid',
    borderDash: [],
    svgDashArray: '',
    strokeWidth: 2.5,
    icon: 'trending_up',
    accentLight: '#059669',
    accentDark: '#34d399',
  },
  CUSTOM: {
    category: 'CUSTOM',
    order: 40,
    pattern: 'dashdot',
    borderDash: [6, 3, 2, 3],
    svgDashArray: '5 2 1.5 2',
    strokeWidth: 2.1,
    icon: 'tune',
    accentLight: '#7c3aed',
    accentDark: '#a78bfa',
  },
}

const FALLBACK_CATEGORY_META: CategoryVisualMeta = {
  category: 'OTHER',
  order: 100,
  pattern: 'dashdot',
  borderDash: [6, 3, 2, 3],
  svgDashArray: '5 2 1.5 2',
  strokeWidth: 2.1,
  icon: 'category',
  accentLight: '#6366f1',
  accentDark: '#818cf8',
}

/**
 * Curated high-contrast palette for the 8 seeded macro indicators.
 * Distinct across both light and dark surfaces, avoiding near-duplicate hues
 * (e.g., KR_M2 cyan vs US_M2 indigo; GOLD amber vs COPPER terracotta vs SILVER slate).
 */
export const HIGH_CONTRAST_SERIES_PALETTE: Record<string, SeriesPaletteEntry> = {
  GOLD: { light: '#D97706', dark: '#FBBF24', seedColor: '#F59E0B' },
  SILVER: { light: '#475569', dark: '#CBD5E1', seedColor: '#64748B' },
  COPPER: { light: '#C2410C', dark: '#FB923C', seedColor: '#EA580C' },
  KR_M2: { light: '#0284C7', dark: '#38BDF8', seedColor: '#0EA5E9' },
  US_M2: { light: '#4F46E5', dark: '#818CF8', seedColor: '#2563EB' },
  KOSPI: { light: '#E11D48', dark: '#FB7185', seedColor: '#EF4444' },
  SP500: { light: '#059669', dark: '#34D399', seedColor: '#10B981' },
  NIKKEI225: { light: '#9333EA', dark: '#C084FC', seedColor: '#8B5CF6' },
}

const FALLBACK_PALETTE_LIGHT = [
  '#0F766E',
  '#B45309',
  '#BE185D',
  '#1D4ED8',
  '#6D28D9',
  '#15803D',
]

const FALLBACK_PALETTE_DARK = [
  '#2DD4BF',
  '#FCD34D',
  '#F472B6',
  '#60A5FA',
  '#A78BFA',
  '#4ADE80',
]

export function getCategoryVisualMeta(category: string): CategoryVisualMeta {
  const key = String(category || '').toUpperCase()
  return CATEGORY_VISUAL_MAP[key] ?? { ...FALLBACK_CATEGORY_META, category: key || 'OTHER' }
}

function normalizeHex(color: string | null | undefined): string {
  return String(color || '').trim().toUpperCase()
}

function hashCode(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

export function resolveSeriesColor(
  code: string,
  rawColor: string | null | undefined,
  isDark = false,
): string {
  const normalizedCode = String(code || '').toUpperCase()
  const normalizedRaw = normalizeHex(rawColor)
  const entry = HIGH_CONTRAST_SERIES_PALETTE[normalizedCode]

  if (entry) {
    // Respect explicit admin color customizations while upgrading the default seed colors.
    if (normalizedRaw && normalizedRaw !== normalizeHex(entry.seedColor)) {
      return rawColor!.trim()
    }
    return isDark ? entry.dark : entry.light
  }

  if (/^#[0-9A-F]{6}$/i.test(normalizedRaw)) {
    return rawColor!.trim()
  }

  const fallback = isDark ? FALLBACK_PALETTE_DARK : FALLBACK_PALETTE_LIGHT
  return fallback[hashCode(normalizedCode) % fallback.length]
}

export function getSeriesVisualStyle(
  item: { code: string; category: string; color?: string | null },
  isDark = false,
): SeriesVisualStyle {
  const categoryMeta = getCategoryVisualMeta(item.category)
  return {
    color: resolveSeriesColor(item.code, item.color, isDark),
    borderDash: [...categoryMeta.borderDash],
    svgDashArray: categoryMeta.svgDashArray,
    pattern: categoryMeta.pattern,
    strokeWidth: categoryMeta.strokeWidth,
    icon: categoryMeta.icon,
    categoryMeta,
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace(/^#/, '')
  const clampedAlpha = Math.max(0, Math.min(1, alpha))
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16)
    const g = parseInt(clean[1] + clean[1], 16)
    const b = parseInt(clean[2] + clean[2], 16)
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`
    }
  }
  return hex
}

export function groupIndicatorsByCategory<T extends { category: string }>(
  items: readonly T[],
): CategoryGroup<T>[] {
  const buckets = new Map<string, T[]>()
  for (const item of items) {
    const key = String(item.category || 'CUSTOM').toUpperCase()
    const list = buckets.get(key)
    if (list) {
      list.push(item)
    } else {
      buckets.set(key, [item])
    }
  }

  return Array.from(buckets.entries())
    .map(([category, groupItems]) => ({
      category,
      items: groupItems,
      meta: getCategoryVisualMeta(category),
    }))
    .sort((a, b) => {
      if (a.meta.order !== b.meta.order) return a.meta.order - b.meta.order
      return a.category.localeCompare(b.category)
    })
}

export function findLatestValidPoint(
  series: IndicatorSeries,
  datasetIndex: number,
): SeriesLatestPoint | null {
  const points: readonly DailySeriesPoint[] = series.points ?? []
  for (let i = points.length - 1; i >= 0; i -= 1) {
    const pt = points[i]
    if (pt && pt.percentile !== null && Number.isFinite(pt.percentile)) {
      return {
        series,
        datasetIndex,
        dataIndex: i,
        date: pt.date,
        percentile: pt.percentile,
        rawValue: pt.rawValue,
        observedDate: pt.observedDate,
        isCarriedForward: pt.isCarriedForward,
      }
    }
  }
  return null
}

function selectAnchor(items: readonly SeriesLatestPoint[]): SeriesLatestPoint {
  // Prefer the rightmost point on the chart; break ties by first item order.
  let chosen = items[0]
  for (let i = 1; i < items.length; i += 1) {
    if (items[i].dataIndex > chosen.dataIndex) {
      chosen = items[i]
    }
  }
  return chosen
}

export function computeCurrentExtremes(
  visibleSeries: readonly IndicatorSeries[],
): CurrentExtremesResult {
  const latestPoints: SeriesLatestPoint[] = []
  visibleSeries.forEach((series, datasetIndex) => {
    const pt = findLatestValidPoint(series, datasetIndex)
    if (pt) latestPoints.push(pt)
  })

  if (latestPoints.length === 0) {
    return { max: null, min: null, isSingleOrAllTied: false }
  }

  let maxVal = -Infinity
  let minVal = Infinity
  for (const pt of latestPoints) {
    if (pt.percentile > maxVal) maxVal = pt.percentile
    if (pt.percentile < minVal) minVal = pt.percentile
  }

  const maxItems = latestPoints.filter((pt) => Math.abs(pt.percentile - maxVal) <= EPSILON)
  const minItems = latestPoints.filter((pt) => Math.abs(pt.percentile - minVal) <= EPSILON)
  const isSingleOrAllTied = Math.abs(maxVal - minVal) <= EPSILON

  return {
    max: {
      value: maxVal,
      items: maxItems,
      anchor: selectAnchor(maxItems),
    },
    min: {
      value: minVal,
      items: minItems,
      anchor: selectAnchor(minItems),
    },
    isSingleOrAllTied,
  }
}

/**
 * Produces a concise indicator label for compact canvas pills.
 * Example: "한국 통화량 (KR M2)" -> "한국 통화량", "금 (Gold)" -> "금"
 */
export function compactIndicatorName(
  item: { name: string; nameEn?: string | null; code?: string },
  locale = 'ko',
): string {
  const useEn = locale.toLowerCase().startsWith('en') && item.nameEn && item.nameEn.trim().length > 0
  const base = (useEn ? item.nameEn! : item.name || item.code || '').trim()
  const stripped = base.replace(/\s*\([^)]*\)\s*$/, '').trim()
  return stripped.length > 0 ? stripped : base
}

export function formatExtremeLabel(
  kind: 'max' | 'min' | 'single',
  group: ExtremeGroup,
  templates: ExtremeLabelTemplates,
  locale = 'ko',
): string {
  const prefix =
    kind === 'max'
      ? templates.maxPrefix
      : kind === 'min'
        ? templates.minPrefix
        : templates.singlePrefix
  const names = group.items.map((pt) => compactIndicatorName(pt.series, locale))
  const firstName = names[0] ?? ''
  const namePart =
    names.length > 1 ? `${firstName} ${templates.othersSuffix(names.length - 1)}` : firstName
  return `${prefix} · ${namePart} (${group.value.toFixed(1)}%)`
}

export function formatExtremeListNames(
  group: ExtremeGroup,
  locale = 'ko',
): string {
  return group.items.map((pt) => compactIndicatorName(pt.series, locale)).join(', ')
}

/**
 * Computes clip-free, collision-free pill badge coordinates inside the chart area.
 * - Prefers placing pills cleanly to the left of the endpoint (with a short leader gap)
 *   so right-edge data points never clip outside the canvas.
 * - Flips to the right when an endpoint sits near the left edge (e.g., 1-point chart).
 * - Clamps vertically inside [chartArea.top + 2, chartArea.bottom - 2] and separates
 *   MAX and MIN vertically whenever their anchor points are close.
 */
export function computeExtremeBadgeLayout(
  badges: readonly BadgeBoxInput[],
  chartArea: ChartAreaBounds,
  options?: {
    leaderGap?: number
    edgeMargin?: number
    minVerticalGap?: number
  },
): BadgePlacement[] {
  if (badges.length === 0) return []

  const leaderGap = options?.leaderGap ?? 14
  const edgeMargin = options?.edgeMargin ?? 6
  const minVerticalGap = options?.minVerticalGap ?? 8

  const plotWidth = Math.max(0, chartArea.right - chartArea.left)
  const plotHeight = Math.max(0, chartArea.bottom - chartArea.top)

  const placed: BadgePlacement[] = badges.map((badge) => {
    const clampedWidth = Math.min(badge.width, Math.max(40, plotWidth - edgeMargin * 2))
    const clampedHeight = Math.min(badge.height, Math.max(18, plotHeight - 4))

    // Horizontal placement: prefer left of anchor, flip right if not enough room on left.
    let side: 'left' | 'right' = 'left'
    let boxX = badge.anchorX - leaderGap - clampedWidth
    if (boxX < chartArea.left + edgeMargin) {
      const rightCandidate = badge.anchorX + leaderGap
      if (rightCandidate + clampedWidth <= chartArea.right - edgeMargin) {
        side = 'right'
        boxX = rightCandidate
      } else {
        boxX = Math.max(
          chartArea.left + edgeMargin,
          Math.min(chartArea.right - edgeMargin - clampedWidth, boxX),
        )
      }
    }

    const minCenterY = chartArea.top + clampedHeight / 2 + 2
    const maxCenterY = chartArea.bottom - clampedHeight / 2 - 2
    const centerY =
      minCenterY <= maxCenterY
        ? Math.max(minCenterY, Math.min(maxCenterY, badge.anchorY))
        : (chartArea.top + chartArea.bottom) / 2

    return {
      key: badge.key,
      anchorX: badge.anchorX,
      anchorY: badge.anchorY,
      boxX,
      boxY: centerY - clampedHeight / 2,
      width: clampedWidth,
      height: clampedHeight,
      side,
      needsLeader: true,
    }
  })

  // Resolve vertical overlap for two badges (MAX sits above MIN).
  if (placed.length === 2) {
    const ordered = [...placed].sort((a, b) => a.anchorY - b.anchorY)
    const upper = ordered[0]
    const lower = ordered[1]

    const upperCenter = upper.boxY + upper.height / 2
    const lowerCenter = lower.boxY + lower.height / 2
    const requiredCenterDist = (upper.height + lower.height) / 2 + minVerticalGap

    const horizontalOverlap =
      upper.boxX < lower.boxX + lower.width + 6 && lower.boxX < upper.boxX + upper.width + 6

    if (horizontalOverlap && lowerCenter - upperCenter < requiredCenterDist) {
      const mid = (upperCenter + lowerCenter) / 2
      let nextUpperCenter = mid - requiredCenterDist / 2
      let nextLowerCenter = mid + requiredCenterDist / 2

      const upperMinCenter = chartArea.top + upper.height / 2 + 2
      const lowerMaxCenter = chartArea.bottom - lower.height / 2 - 2

      if (nextUpperCenter < upperMinCenter) {
        nextUpperCenter = upperMinCenter
        nextLowerCenter = Math.min(lowerMaxCenter, nextUpperCenter + requiredCenterDist)
      } else if (nextLowerCenter > lowerMaxCenter) {
        nextLowerCenter = lowerMaxCenter
        nextUpperCenter = Math.max(upperMinCenter, nextLowerCenter - requiredCenterDist)
      }

      upper.boxY = nextUpperCenter - upper.height / 2
      lower.boxY = nextLowerCenter - lower.height / 2
    }
  }

  return placed
}

export function sortTooltipItemsByPercentile<T extends TooltipSortItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const av = a.parsedY !== null && a.parsedY !== undefined && Number.isFinite(a.parsedY)
      ? a.parsedY
      : -Infinity
    const bv = b.parsedY !== null && b.parsedY !== undefined && Number.isFinite(b.parsedY)
      ? b.parsedY
      : -Infinity
    if (bv !== av) return bv - av
    return a.datasetIndex - b.datasetIndex
  })
}

export function formatMacroValue(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-'
  const abs = Math.abs(val)
  const maximumFractionDigits = abs >= 1000 ? 1 : abs >= 10 ? 2 : 3
  return new Intl.NumberFormat(undefined, { maximumFractionDigits }).format(val)
}
