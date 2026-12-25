<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-lg">
      <div>
        <h4 class="q-my-none">{{ t('asset.title') }}</h4>
        <p class="text-grey-7 q-mb-none">
          {{ t('asset.subtitle') }}<span v-if="overview?.date"> · {{ t('asset.asOf', { date: overview.date }) }}</span>
        </p>
      </div>
      <div class="row q-gutter-sm">
        <q-btn outline color="primary" icon="notifications_active" :label="t('asset.testNotify')" :loading="testing" data-test="asset-test-notify" @click="testNotify" />
        <q-btn color="primary" icon="sync" :label="t('asset.sync')" :loading="syncing" data-test="asset-sync" @click="sync" />
      </div>
    </div>

    <q-banner v-if="!loading && !overview?.date" class="bg-grey-2 q-mb-md">{{ t('asset.empty') }}</q-banner>

    <template v-if="overview?.date">
      <div class="row q-col-gutter-md q-mb-md">
        <div v-for="kpi in kpis" :key="kpi.label" class="col-12 col-sm-6 col-md">
          <q-card flat bordered>
            <q-card-section>
              <div class="text-caption text-grey-7">{{ kpi.label }}</div>
              <div class="text-h6" :class="kpi.tone">{{ won(kpi.value) }}</div>
              <div v-if="kpi.rate !== undefined" class="text-caption" :class="kpi.tone">{{ pct(kpi.rate) }}</div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-12 col-md-8">
          <q-card flat bordered>
            <q-card-section class="row items-center justify-between">
              <div class="text-subtitle1">{{ t('asset.trend') }}</div>
              <q-btn-toggle v-model="days" dense flat toggle-color="primary" :options="dayOptions" @update:model-value="loadHistory" />
            </q-card-section>
            <q-card-section style="height: 300px">
              <Line :data="trendData" :options="trendOptions" />
            </q-card-section>
          </q-card>
        </div>
        <div class="col-12 col-md-4">
          <q-card flat bordered>
            <q-card-section class="text-subtitle1">{{ t('asset.allocation') }}</q-card-section>
            <q-card-section style="height: 300px">
              <Doughnut :data="allocationData" :options="allocationOptions" />
            </q-card-section>
          </q-card>
        </div>
      </div>

      <q-card flat bordered>
        <q-card-section class="text-subtitle1">{{ t('asset.holdings') }}</q-card-section>
        <q-table :rows="overview.holdings" :columns="columns" :row-key="(r: AssetHolding) => `${r.accountSeq}-${r.symbol}`" flat :pagination="{ rowsPerPage: 0 }" hide-bottom>
          <template #body-cell-profitRate="props">
            <q-td :props="props" :class="tone(props.value)">{{ pct(props.value) }}</q-td>
          </template>
          <template #body-cell-dailyProfitRate="props">
            <q-td :props="props" :class="tone(props.value)">{{ pct(props.value) }}</q-td>
          </template>
        </q-table>
      </q-card>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { Line, Doughnut } from 'vue-chartjs'
import { Chart as ChartJS, ArcElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'
import { assetApi, type AssetHistoryPoint, type AssetHolding, type AssetOverview, type ChannelResult } from '../api/client'

ChartJS.register(ArcElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip)

const { t } = useI18n()
const $q = useQuasar()

const overview = ref<AssetOverview | null>(null)
const history = ref<AssetHistoryPoint[]>([])
const loading = ref(false)
const syncing = ref(false)
const testing = ref(false)
const days = ref(90)
const dayOptions = [
  { label: '1M', value: 30 },
  { label: '3M', value: 90 },
  { label: '1Y', value: 365 },
]

const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`
const pct = (r: number) => `${r >= 0 ? '+' : ''}${(r * 100).toFixed(2)}%`
// 국내 관례: 상승 빨강, 하락 파랑
const tone = (n: number) => (n > 0 ? 'text-red-7' : n < 0 ? 'text-blue-7' : '')

const totals = computed(() => {
  const s = overview.value?.summaries ?? []
  const add = (f: (x: (typeof s)[number]) => number) => s.reduce((a, x) => a + f(x), 0)
  const marketValue = add((x) => x.marketValueKrw)
  const cash = add((x) => x.cashKrw + x.cashUsd * (x.usdKrw ?? 0))
  const purchase = add((x) => x.purchaseKrw)
  const profit = add((x) => x.profitKrw)
  const daily = add((x) => x.dailyProfitKrw)
  return { marketValue, cash, purchase, profit, daily }
})

const kpis = computed(() => {
  const x = totals.value
  return [
    { label: t('asset.totalAsset'), value: x.marketValue + x.cash, tone: '' },
    { label: t('asset.marketValue'), value: x.marketValue, tone: '' },
    { label: t('asset.cash'), value: x.cash, tone: '' },
    { label: t('asset.profit'), value: x.profit, rate: x.purchase ? x.profit / x.purchase : 0, tone: tone(x.profit) },
    { label: t('asset.dailyProfit'), value: x.daily, rate: x.marketValue - x.daily ? x.daily / (x.marketValue - x.daily) : 0, tone: tone(x.daily) },
  ]
})

const trendData = computed(() => ({
  labels: history.value.map((p) => p.date),
  datasets: [
    { label: t('asset.totalAsset'), data: history.value.map((p) => p.marketValueKrw + p.cashKrw), borderColor: '#1976d2', backgroundColor: 'rgba(25,118,210,0.08)', fill: true, tension: 0.2, pointRadius: 0 },
    { label: t('asset.principal'), data: history.value.map((p) => p.purchaseKrw + p.cashKrw), borderColor: '#9e9e9e', borderDash: [4, 4], pointRadius: 0 },
  ],
}))
const trendOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index' as const, intersect: false },
  plugins: { tooltip: { callbacks: { label: (c: any) => `${c.dataset.label}: ${won(c.parsed.y)}` } } },
  scales: { y: { ticks: { callback: (v: any) => `${(Number(v) / 1e4).toLocaleString('ko-KR')}만` } } },
}

const PALETTE = ['#1976d2', '#26a69a', '#ffa000', '#7e57c2', '#ef5350', '#66bb6a', '#8d6e63', '#bdbdbd']
const allocationData = computed(() => {
  const rows = [...(overview.value?.holdings ?? [])].sort((a, b) => b.marketValueKrw - a.marketValueKrw)
  const top = rows.slice(0, PALETTE.length - 1)
  const rest = rows.slice(PALETTE.length - 1).reduce((a, r) => a + r.marketValueKrw, 0)
  const labels = top.map((r) => r.name)
  const data = top.map((r) => r.marketValueKrw)
  if (rest > 0) {
    labels.push(t('asset.others'))
    data.push(rest)
  }
  return { labels, datasets: [{ data, backgroundColor: PALETTE.slice(0, data.length) }] }
})
const allocationOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom' as const },
    tooltip: { callbacks: { label: (c: any) => `${c.label}: ${won(c.parsed)} (${((c.parsed / totals.value.marketValue) * 100).toFixed(1)}%)` } },
  },
}

const price = (r: AssetHolding, v: number) => (r.currency === 'USD' ? `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : won(v))
const columns = computed(() => [
  { name: 'name', label: t('asset.col.name'), field: (r: AssetHolding) => `${r.name} (${r.symbol})`, align: 'left' as const, sortable: true },
  { name: 'quantity', label: t('asset.col.quantity'), field: 'quantity', sortable: true },
  { name: 'avgPrice', label: t('asset.col.avgPrice'), field: (r: AssetHolding) => price(r, r.avgPrice) },
  { name: 'lastPrice', label: t('asset.col.lastPrice'), field: (r: AssetHolding) => price(r, r.lastPrice) },
  { name: 'marketValueKrw', label: t('asset.col.marketValueKrw'), field: 'marketValueKrw', format: won, sortable: true },
  { name: 'weight', label: t('asset.col.weight'), field: (r: AssetHolding) => (totals.value.marketValue ? r.marketValueKrw / totals.value.marketValue : 0), format: (v: number) => `${(v * 100).toFixed(1)}%`, sortable: true },
  { name: 'profitRate', label: t('asset.col.profitRate'), field: 'profitRate', sortable: true },
  { name: 'dailyProfitRate', label: t('asset.col.dailyProfitRate'), field: 'dailyProfitRate', sortable: true },
])

async function loadHistory() {
  history.value = await assetApi.history(days.value)
}

async function load() {
  loading.value = true
  try {
    overview.value = await assetApi.overview()
    await loadHistory()
  } finally {
    loading.value = false
  }
}

async function sync() {
  syncing.value = true
  try {
    const r = await assetApi.sync()
    $q.notify({ type: 'positive', message: t('asset.synced', r) })
    await load()
  } finally {
    syncing.value = false
  }
}

async function testNotify() {
  testing.value = true
  try {
    const r = await assetApi.testNotify()
    const line = (name: string, c: ChannelResult) => `${name}: ${t(`asset.channel.${c.status}`)}${c.error ? ` (${c.error})` : ''}`
    const statuses = [r.telegram.status, r.slack.status]
    $q.notify({
      type: statuses.includes('failed') ? 'negative' : statuses.includes('sent') ? 'positive' : 'warning',
      message: t('asset.testNotifyResult'),
      caption: [line('Telegram', r.telegram), line('Slack', r.slack)].join(' · '),
      timeout: 8000,
    })
  } finally {
    testing.value = false
  }
}

onMounted(load)
</script>
