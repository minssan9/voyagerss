<template>
  <div class="invest-chart-wrap" data-testid="invest-percentile-chart">
    <Line v-if="hasPoints" :data="chartData" :options="chartOptions" />
    <div v-else class="invest-chart-empty">
      <q-icon name="show_chart" size="42px" color="grey-5" />
      <div>{{ emptyText }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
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
  type ChartData,
  type ChartOptions,
} from 'chart.js'
import type { IndicatorSeries } from '../api/api-invest'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const props = defineProps<{
  dates: string[]
  series: IndicatorSeries[]
  visibleCodes: string[]
  emptyText: string
}>()

const $q = useQuasar()
const { t } = useI18n()

const visibleSeries = computed(() =>
  props.series.filter((item) => props.visibleCodes.includes(item.code)),
)

const hasPoints = computed(() => props.dates.length > 0 && visibleSeries.value.length > 0)

function formatNumber(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '-'
  const abs = Math.abs(val)
  const maximumFractionDigits = abs >= 1000 ? 1 : abs >= 10 ? 2 : 3
  return new Intl.NumberFormat(undefined, { maximumFractionDigits }).format(val)
}

const chartData = computed<ChartData<'line'>>(() => ({
  labels: props.dates,
  datasets: visibleSeries.value.map((item) => ({
    label: `${item.name} (${item.code})`,
    data: item.points.map((pt) => pt.percentile),
    borderColor: item.color,
    backgroundColor: `${item.color}22`,
    borderWidth: 2,
    pointRadius: props.dates.length <= 45 ? 2 : 0,
    pointHoverRadius: 5,
    tension: 0.15,
    spanGaps: true,
    fill: false,
  })),
}))

const chartOptions = computed<ChartOptions<'line'>>(() => {
  const isDark = $q.dark.isActive
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)'
  const tickColor = isDark ? '#a1a1a6' : '#64748b'

  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: isDark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(15, 23, 42, 0.94)',
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        padding: 12,
        cornerRadius: 10,
        callbacks: {
          label(ctx) {
            const seriesItem = visibleSeries.value[ctx.datasetIndex]
            if (!seriesItem) return ''
            const pt = seriesItem.points[ctx.dataIndex]
            if (!pt || pt.percentile === null) {
              return `${seriesItem.name}: -`
            }
            const unitSuffix = seriesItem.unit ? ` ${seriesItem.unit}` : ''
            const rawStr = `${formatNumber(pt.rawValue)}${unitSuffix}`
            const carryNote =
              pt.isCarriedForward && pt.observedDate
                ? ` [${t('invest.dashboard.tooltip.observedDate')}: ${pt.observedDate}]`
                : ''
            return `${seriesItem.name}: ${pt.percentile.toFixed(1)}% (${rawStr})${carryNote}`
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
          stepSize: 25,
          callback(val) {
            return `${val}%`
          },
        },
      },
    },
  }
})
</script>
