<template>
  <div
    class="invest-chart-wrap"
    data-testid="invest-percentile-chart"
    @mouseleave="handleChartMouseLeave"
  >
    <Line
      v-if="hasPoints"
      ref="lineChartRef"
      :data="chartData"
      :options="chartOptions"
      :plugins="chartPlugins"
    />
    <div v-else class="invest-chart-empty">
      <q-icon name="show_chart" size="42px" color="grey-5" />
      <div>{{ emptyText }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type Chart,
  type ChartData,
  type ChartEvent,
  type ChartOptions,
  type Plugin,
  type TooltipItem,
} from 'chart.js'
import type { IndicatorSeries } from '../api/api-invest'
import {
  computeCurrentExtremes,
  computeExtremeBadgeLayout,
  formatExtremeLabel,
  formatMacroValue,
  getSeriesVisualStyle,
  hexToRgba,
  type BadgeBoxInput,
  type ExtremeGroup,
  type ExtremeLabelTemplates,
} from '../utils/macro-chart-helpers'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const props = withDefaults(
  defineProps<{
    dates: string[]
    series: IndicatorSeries[]
    visibleCodes: string[]
    emptyText: string
    hoveredCode?: string | null
    hoveredCategory?: string | null
  }>(),
  {
    hoveredCode: null,
    hoveredCategory: null,
  },
)

const emit = defineEmits<{
  (e: 'hover-code', code: string | null): void
}>()

const $q = useQuasar()
const { t, locale } = useI18n()

const lineChartRef = ref<{ chart?: Chart<'line'> } | null>(null)
const chartHoveredCode = ref<string | null>(null)

const visibleSeries = computed(() =>
  props.series.filter((item) => props.visibleCodes.includes(item.code)),
)

const hasPoints = computed(() => props.dates.length > 0 && visibleSeries.value.length > 0)

const extremes = computed(() => computeCurrentExtremes(visibleSeries.value))

const activeFocusCodes = computed<Set<string> | null>(() => {
  if (props.hoveredCode) {
    return new Set([props.hoveredCode])
  }
  if (props.hoveredCategory) {
    const target = props.hoveredCategory.toUpperCase()
    const matched = visibleSeries.value
      .filter((item) => item.category.toUpperCase() === target)
      .map((item) => item.code)
    return matched.length > 0 ? new Set(matched) : null
  }
  if (chartHoveredCode.value) {
    return new Set([chartHoveredCode.value])
  }
  return null
})

function handleChartMouseLeave() {
  if (chartHoveredCode.value !== null) {
    chartHoveredCode.value = null
    emit('hover-code', null)
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function fitLabelText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  const ellipsis = '…'
  let trimmed = text
  while (trimmed.length > 4 && ctx.measureText(`${trimmed}${ellipsis}`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1)
  }
  return `${trimmed}${ellipsis}`
}

/**
 * Draws subtle High (80-100%) and Low (0-20%) shaded percentile bands
 * plus crisp dashed reference lines at 20%, 50%, and 80%.
 */
const percentileZonesPlugin: Plugin<'line'> = {
  id: 'investPercentileZones',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea, scales } = chart
    const yScale = scales.y
    if (!chartArea || !yScale) return

    const isDark = $q.dark.isActive
    const { left, right } = chartArea
    const width = right - left
    if (width <= 0) return

    const y100 = yScale.getPixelForValue(100)
    const y80 = yScale.getPixelForValue(80)
    const y50 = yScale.getPixelForValue(50)
    const y20 = yScale.getPixelForValue(20)
    const y0 = yScale.getPixelForValue(0)

    ctx.save()

    // High zone band (80% - 100%)
    ctx.fillStyle = isDark ? 'rgba(248, 113, 113, 0.085)' : 'rgba(239, 68, 68, 0.048)'
    ctx.fillRect(left, y100, width, y80 - y100)

    // Low zone band (0% - 20%)
    ctx.fillStyle = isDark ? 'rgba(52, 211, 153, 0.085)' : 'rgba(16, 185, 129, 0.05)'
    ctx.fillRect(left, y20, width, y0 - y20)

    // Reference lines: 80%, 50%, 20%
    const refLines = [
      {
        y: y80,
        dash: [4, 4],
        color: isDark ? 'rgba(248, 113, 113, 0.34)' : 'rgba(220, 38, 38, 0.24)',
        width: 1,
      },
      {
        y: y50,
        dash: [6, 4],
        color: isDark ? 'rgba(148, 163, 184, 0.36)' : 'rgba(71, 85, 105, 0.26)',
        width: 1.15,
      },
      {
        y: y20,
        dash: [4, 4],
        color: isDark ? 'rgba(52, 211, 153, 0.34)' : 'rgba(5, 150, 105, 0.24)',
        width: 1,
      },
    ]

    for (const line of refLines) {
      ctx.beginPath()
      ctx.setLineDash(line.dash)
      ctx.strokeStyle = line.color
      ctx.lineWidth = line.width
      ctx.moveTo(left, line.y)
      ctx.lineTo(right, line.y)
      ctx.stroke()
    }
    ctx.setLineDash([])

    // Subtle zone watermark tags on the left side (never collides with right-edge badges)
    if (width >= 260) {
      ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillStyle = isDark ? 'rgba(252, 165, 165, 0.65)' : 'rgba(185, 28, 28, 0.55)'
      ctx.fillText(t('invest.dashboard.zones.high'), left + 8, y100 + 5)

      ctx.textBaseline = 'bottom'
      ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.72)' : 'rgba(71, 85, 105, 0.62)'
      ctx.fillText(t('invest.dashboard.zones.median'), left + 8, y50 - 3)

      ctx.fillStyle = isDark ? 'rgba(110, 231, 183, 0.65)' : 'rgba(4, 120, 87, 0.55)'
      ctx.fillText(t('invest.dashboard.zones.low'), left + 8, y0 - 5)
    }

    ctx.restore()
  },
}

/**
 * Draws highlighted endpoint markers and collision-free, clip-free pill labels
 * directly on the canvas for the current MAX and MIN visible indicators.
 */
const currentExtremesPlugin: Plugin<'line'> = {
  id: 'investCurrentExtremes',
  afterDatasetsDraw(chart) {
    const ext = extremes.value
    if (!ext.max || !chart.chartArea) return

    const { ctx, chartArea } = chart
    const isDark = $q.dark.isActive
    const currentLocale = String(locale.value || 'ko')

    const templates: ExtremeLabelTemplates = {
      maxPrefix: t('invest.dashboard.extremes.max'),
      minPrefix: t('invest.dashboard.extremes.min'),
      singlePrefix: t('invest.dashboard.extremes.current'),
      othersSuffix: (extraCount: number) =>
        t('invest.dashboard.extremes.others', { count: extraCount }),
    }

    const targets: Array<{ key: 'max' | 'min' | 'single'; group: ExtremeGroup }> =
      ext.isSingleOrAllTied
        ? [{ key: 'single', group: ext.max }]
        : [
            { key: 'max', group: ext.max },
            ...(ext.min ? [{ key: 'min' as const, group: ext.min }] : []),
          ]

    ctx.save()
    ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'

    const plotWidth = Math.max(0, chartArea.right - chartArea.left)
    const maxBadgeWidth = Math.max(120, Math.min(280, plotWidth - 28))
    const badgeHeight = 26
    const paddingX = 10

    interface ResolvedBadgeMeta {
      key: 'max' | 'min' | 'single'
      group: ExtremeGroup
      label: string
      dotColors: string[]
      anchorX: number
      anchorY: number
      width: number
      height: number
    }

    const resolvedBadges: ResolvedBadgeMeta[] = []

    for (const target of targets) {
      const anchor = target.group.anchor
      const anchorMeta = chart.getDatasetMeta(anchor.datasetIndex)
      const anchorPoint = anchorMeta?.data?.[anchor.dataIndex]
      if (!anchorPoint || !Number.isFinite(anchorPoint.x) || !Number.isFinite(anchorPoint.y)) {
        continue
      }

      // Draw highlighted markers on all tied latest points for this extreme group
      for (const item of target.group.items) {
        const meta = chart.getDatasetMeta(item.datasetIndex)
        const pt = meta?.data?.[item.dataIndex]
        if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue
        const style = getSeriesVisualStyle(item.series, isDark)

        // Outer halo
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2)
        ctx.fillStyle = hexToRgba(style.color, isDark ? 0.3 : 0.2)
        ctx.fill()

        // Crisp contrasting ring
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, 5.8, 0, Math.PI * 2)
        ctx.fillStyle = isDark ? '#18181b' : '#ffffff'
        ctx.fill()

        // Inner colored dot
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2)
        ctx.fillStyle = style.color
        ctx.fill()
      }

      const rawLabel = formatExtremeLabel(target.key, target.group, templates, currentLocale)
      const dotColors = target.group.items
        .slice(0, 3)
        .map((item) => getSeriesVisualStyle(item.series, isDark).color)
      const dotsWidth = dotColors.length > 1 ? 8 + (dotColors.length - 1) * 6 : 8
      const dotsGap = 7
      const maxTextWidth = Math.max(60, maxBadgeWidth - paddingX * 2 - dotsWidth - dotsGap)
      const label = fitLabelText(ctx, rawLabel, maxTextWidth)
      const textWidth = ctx.measureText(label).width
      const badgeWidth = Math.ceil(paddingX * 2 + dotsWidth + dotsGap + textWidth)

      resolvedBadges.push({
        key: target.key,
        group: target.group,
        label,
        dotColors,
        anchorX: anchorPoint.x,
        anchorY: anchorPoint.y,
        width: badgeWidth,
        height: badgeHeight,
      })
    }

    const layoutInputs: BadgeBoxInput[] = resolvedBadges.map((b) => ({
      key: b.key,
      anchorX: b.anchorX,
      anchorY: b.anchorY,
      width: b.width,
      height: b.height,
    }))

    const placements = computeExtremeBadgeLayout(layoutInputs, chartArea, {
      leaderGap: 14,
      edgeMargin: 6,
      minVerticalGap: 8,
    })

    for (const placement of placements) {
      const badge = resolvedBadges.find((b) => b.key === placement.key)
      if (!badge) continue

      const accentBorder =
        badge.key === 'max'
          ? isDark
            ? 'rgba(248, 113, 113, 0.72)'
            : 'rgba(220, 38, 38, 0.52)'
          : badge.key === 'min'
            ? isDark
              ? 'rgba(56, 189, 248, 0.72)'
              : 'rgba(2, 132, 199, 0.52)'
            : hexToRgba(badge.dotColors[0] || '#4d6efc', 0.65)

      const boxCenterY = placement.boxY + placement.height / 2
      const leaderStartX =
        placement.side === 'left' ? placement.boxX + placement.width : placement.boxX

      // Short leader line connecting pill to highlighted marker
      const dx = placement.anchorX - leaderStartX
      const dy = placement.anchorY - boxCenterY
      const dist = Math.hypot(dx, dy)
      if (dist > 7) {
        const stopRatio = Math.max(0, (dist - 7) / dist)
        ctx.save()
        ctx.beginPath()
        ctx.strokeStyle = accentBorder
        ctx.lineWidth = 1.25
        ctx.setLineDash([3, 2])
        ctx.moveTo(leaderStartX, boxCenterY)
        ctx.lineTo(leaderStartX + dx * stopRatio, boxCenterY + dy * stopRatio)
        ctx.stroke()
        ctx.restore()
      }

      // Pill container with soft elevation shadow
      ctx.save()
      ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.12)'
      ctx.shadowBlur = 8
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 2
      drawRoundedRect(ctx, placement.boxX, placement.boxY, placement.width, placement.height, 13)
      ctx.fillStyle = isDark ? 'rgba(24, 24, 27, 0.94)' : 'rgba(255, 255, 255, 0.95)'
      ctx.fill()
      ctx.restore()

      // Pill border
      drawRoundedRect(ctx, placement.boxX, placement.boxY, placement.width, placement.height, 13)
      ctx.strokeStyle = accentBorder
      ctx.lineWidth = 1.2
      ctx.stroke()

      // Overlapping indicator color dots (shows all colors for tied leaders!)
      const dotStartX = placement.boxX + paddingX + 4
      badge.dotColors.forEach((dotColor, idx) => {
        const cx = dotStartX + idx * 6
        ctx.beginPath()
        ctx.arc(cx, boxCenterY, 4.3, 0, Math.PI * 2)
        ctx.fillStyle = isDark ? '#18181b' : '#ffffff'
        ctx.fill()

        ctx.beginPath()
        ctx.arc(cx, boxCenterY, 3.4, 0, Math.PI * 2)
        ctx.fillStyle = dotColor
        ctx.fill()
      })

      const dotsWidth = badge.dotColors.length > 1 ? 8 + (badge.dotColors.length - 1) * 6 : 8
      const textX = placement.boxX + paddingX + dotsWidth + 7

      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(badge.label, textX, boxCenterY + 0.5)
    }

    ctx.restore()
  },
}

const chartPlugins: Plugin<'line'>[] = [percentileZonesPlugin, currentExtremesPlugin]

function resolveDatasetPresentation(
  item: IndicatorSeries,
  isDark: boolean,
  focusSet: Set<string> | null,
) {
  const style = getSeriesVisualStyle(item, isDark)
  const isFocused = focusSet ? focusSet.has(item.code) : false
  const isDimmed = focusSet ? !isFocused : false

  const borderColor = isDimmed
    ? hexToRgba(style.color, isDark ? 0.17 : 0.15)
    : style.color
  const borderWidth = isFocused
    ? style.strokeWidth + 1.15
    : isDimmed
      ? Math.max(1.25, style.strokeWidth - 0.9)
      : style.strokeWidth
  const order = isFocused ? 0 : isDimmed ? 3 : 1

  return {
    style,
    borderColor,
    borderWidth,
    order,
    isFocused,
    isDimmed,
  }
}

const chartData = computed<ChartData<'line'>>(() => {
  const isDark = $q.dark.isActive
  const showInlinePoints = props.dates.length <= 35

  return {
    labels: props.dates,
    datasets: visibleSeries.value.map((item) => {
      const pres = resolveDatasetPresentation(item, isDark, null)
      return {
        label: `${item.name} (${item.code})`,
        data: item.points.map((pt) => pt.percentile),
        borderColor: pres.borderColor,
        backgroundColor: hexToRgba(pres.style.color, 0.14),
        borderDash: pres.style.borderDash,
        borderWidth: pres.borderWidth,
        order: pres.order,
        pointRadius: showInlinePoints ? 2.6 : 0,
        pointHoverRadius: 6,
        pointHoverBorderWidth: 2,
        pointHoverBackgroundColor: pres.style.color,
        pointHoverBorderColor: isDark ? '#18181b' : '#ffffff',
        tension: 0.16,
        spanGaps: true,
        fill: false,
      }
    }),
  }
})

function applyFocusStylesSilently() {
  const chart = lineChartRef.value?.chart
  if (!chart) return

  const isDark = $q.dark.isActive
  const focusSet = activeFocusCodes.value
  const showInlinePoints = props.dates.length <= 35

  chart.data.datasets.forEach((ds, idx) => {
    const item = visibleSeries.value[idx]
    if (!item) return
    const pres = resolveDatasetPresentation(item, isDark, focusSet)
    ds.borderColor = pres.borderColor
    ds.borderWidth = pres.borderWidth
    ds.order = pres.order
    ;(ds as any).borderDash = pres.style.borderDash
    ;(ds as any).pointRadius = showInlinePoints ? (pres.isDimmed ? 1.5 : 2.6) : 0
    ;(ds as any).pointHoverRadius = pres.isDimmed ? 3.5 : 6
  })

  chart.update('none')
}

watch(activeFocusCodes, () => {
  applyFocusStylesSilently()
})

watch(
  [() => props.visibleCodes, () => props.dates, () => props.series, () => $q.dark.isActive, locale],
  () => {
    void nextTick(() => {
      applyFocusStylesSilently()
    })
  },
  { deep: false },
)

const chartOptions = computed<ChartOptions<'line'>>(() => {
  const isDark = $q.dark.isActive
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.07)'
  const tickColor = isDark ? '#a1a1a6' : '#64748b'

  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 200,
    },
    layout: {
      padding: {
        top: 22,
        right: 22,
        bottom: 8,
        left: 6,
      },
    },
    interaction: {
      mode: 'index',
      intersect: false,
    },
    onHover(event: ChartEvent, _elements, chart) {
      if (!event.native || event.x === null || event.y === null) {
        if (chartHoveredCode.value !== null) {
          chartHoveredCode.value = null
          emit('hover-code', null)
        }
        return
      }
      const nearest = chart.getElementsAtEventForMode(
        event.native,
        'nearest',
        { intersect: false, axis: 'xy' },
        true,
      )
      if (nearest.length > 0) {
        const hit = nearest[0]
        const dist = Math.hypot(hit.element.x - event.x, hit.element.y - event.y)
        const targetSeries = dist <= 32 ? visibleSeries.value[hit.datasetIndex] : undefined
        const nextCode = targetSeries?.code ?? null
        if (nextCode !== chartHoveredCode.value) {
          chartHoveredCode.value = nextCode
          emit('hover-code', nextCode)
        }
      } else if (chartHoveredCode.value !== null) {
        chartHoveredCode.value = null
        emit('hover-code', null)
      }
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: isDark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(15, 23, 42, 0.94)',
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(148, 163, 184, 0.28)',
        borderWidth: 1,
        padding: 12,
        boxPadding: 5,
        cornerRadius: 10,
        usePointStyle: true,
        itemSort(a: TooltipItem<'line'>, b: TooltipItem<'line'>) {
          const av = typeof a.parsed.y === 'number' && Number.isFinite(a.parsed.y) ? a.parsed.y : -Infinity
          const bv = typeof b.parsed.y === 'number' && Number.isFinite(b.parsed.y) ? b.parsed.y : -Infinity
          if (bv !== av) return bv - av
          return a.datasetIndex - b.datasetIndex
        },
        callbacks: {
          labelColor(ctx) {
            const seriesItem = visibleSeries.value[ctx.datasetIndex]
            const resolved = seriesItem
              ? getSeriesVisualStyle(seriesItem, isDark).color
              : String(ctx.dataset.borderColor || '#3b82f6')
            return {
              borderColor: resolved,
              backgroundColor: resolved,
              borderWidth: 2,
              borderRadius: 4,
            }
          },
          label(ctx) {
            const seriesItem = visibleSeries.value[ctx.datasetIndex]
            if (!seriesItem) return ''
            const pt = seriesItem.points[ctx.dataIndex]
            if (!pt || pt.percentile === null) {
              return ` ${seriesItem.name}: -`
            }
            const unitSuffix = seriesItem.unit ? ` ${seriesItem.unit}` : ''
            const rawStr = `${formatMacroValue(pt.rawValue)}${unitSuffix}`
            const carryNote =
              pt.isCarriedForward && pt.observedDate && pt.observedDate !== pt.date
                ? ` · ${t('invest.dashboard.tooltip.observedDate')} ${pt.observedDate}`
                : ''
            return ` ${seriesItem.name}: ${pt.percentile.toFixed(1)}% (${rawStr}${carryNote})`
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          color: gridColor,
          display: false,
        },
        ticks: {
          color: tickColor,
          maxTicksLimit: 10,
          autoSkip: true,
          padding: 6,
        },
      },
      y: {
        min: 0,
        max: 100,
        grid: {
          color: gridColor,
        },
        ticks: {
          color: tickColor,
          stepSize: 20,
          padding: 8,
          callback(val) {
            return `${val}%`
          },
        },
      },
    },
  }
})
</script>
