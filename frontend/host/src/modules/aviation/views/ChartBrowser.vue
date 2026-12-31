<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { fetchFaaCycle, type FaaCycle } from '../api/faa-charts'
import { AIRPORTS, displayIdent, filterAirports, groupByDistance } from '../utils/faa-charts'
import {
  listCachedChartMeta,
  loadFaaCycle,
  saveFaaCycle,
  type ChartCacheMeta,
} from '../utils/chart-offline-cache'
import { query, stateFilter } from './chart-browser-state'

const { t } = useI18n()

const cycle = ref<FaaCycle>()
const offline = ref(!navigator.onLine)
const cachedByIdent = ref<{ ident: string; charts: ChartCacheMeta[] }[]>([])

const groups = computed(() => groupByDistance(filterAirports(AIRPORTS, query.value ?? '', stateFilter.value)))
const stateOptions = computed(() => [
  { label: t('aviation.charts.allStates'), value: '' },
  { label: 'GA', value: 'GA' },
  { label: 'AL', value: 'AL' },
])

function refreshCachedCharts() {
  const byIdent = new Map<string, ChartCacheMeta[]>()
  for (const entry of listCachedChartMeta()) {
    const list = byIdent.get(entry.ident) ?? []
    list.push(entry)
    byIdent.set(entry.ident, list)
  }
  cachedByIdent.value = [...byIdent.entries()].map(([ident, charts]) => ({ ident, charts }))
}

function identLabel(ident: string) {
  const airport = AIRPORTS.find((a) => a.id === ident || a.icao === ident)
  return airport ? displayIdent(airport) : ident
}

function syncOffline() {
  offline.value = !navigator.onLine
  refreshCachedCharts()
}

onMounted(async () => {
  window.addEventListener('online', syncOffline)
  window.addEventListener('offline', syncOffline)
  refreshCachedCharts()
  try {
    cycle.value = await fetchFaaCycle()
    saveFaaCycle(cycle.value)
  } catch {
    cycle.value = loadFaaCycle() ?? undefined
  }
})

onUnmounted(() => {
  window.removeEventListener('online', syncOffline)
  window.removeEventListener('offline', syncOffline)
})
</script>

<template>
  <div class="page-faa-charts">
    <header class="page-faa-charts__header">
      <div class="page-faa-charts__title">{{ t('aviation.charts.title') }}</div>
      <div class="page-faa-charts__subtitle">
        {{ t('aviation.charts.subtitle', { count: AIRPORTS.length }) }}
        <span v-if="cycle" class="page-faa-charts__cycle">d-TPP {{ cycle.cycle }}</span>
      </div>
      <q-input
        v-model="query"
        dense
        outlined
        clearable
        debounce="150"
        bg-color="white"
        :placeholder="t('aviation.charts.search')"
        class="page-faa-charts__search"
      >
        <template #prepend><q-icon name="search" /></template>
      </q-input>
      <q-btn-toggle
        v-model="stateFilter"
        :options="stateOptions"
        spread
        no-caps
        unelevated
        dense
        toggle-color="primary"
        color="white"
        text-color="primary"
        class="page-faa-charts__states"
      />
    </header>

    <div v-if="offline" class="page-faa-charts__offline-banner" role="status">
      <q-icon name="cloud_off" />
      {{ t('aviation.charts.offline.banner') }}
    </div>

    <section v-if="cachedByIdent.length" class="page-faa-charts__band page-faa-charts__band--cached">
      <div class="page-faa-charts__band-title">{{ t('aviation.charts.offline.cachedSection') }}</div>
      <template v-for="group in cachedByIdent" :key="group.ident">
        <div class="page-faa-charts__cached-ident">{{ identLabel(group.ident) }}</div>
        <router-link
          v-for="chart in group.charts"
          :key="chart.key"
          :to="{
            name: 'aviation-chart-overlay',
            params: { ident: group.ident },
            query: { pdf: chart.pdf, cycle: chart.cycle, code: chart.code, name: chart.name },
          }"
          class="page-faa-charts__chart page-faa-charts__chart--cached"
        >
          <span class="page-faa-charts__chart-name">
            <q-icon name="layers" /> {{ chart.name }}
          </span>
          <span class="page-faa-charts__tag page-faa-charts__tag--iap">{{ chart.code }}</span>
        </router-link>
      </template>
    </section>

    <section v-for="group in groups" :key="group.key" class="page-faa-charts__band">
      <div class="page-faa-charts__band-title">{{ group.key }} NM · {{ group.airports.length }}</div>
      <router-link
        v-for="airport in group.airports"
        :key="airport.id"
        :to="{ name: 'aviation-chart-airport', params: { ident: airport.id } }"
        class="page-faa-charts__row"
      >
        <div class="page-faa-charts__ident">{{ displayIdent(airport) }}</div>
        <div class="page-faa-charts__main">
          <div class="page-faa-charts__name">{{ airport.name }}</div>
          <div class="page-faa-charts__meta">
            {{ airport.city }}, {{ airport.st }} · RWY {{ airport.rwy[1] }} {{ airport.rwy[0] }}′
          </div>
          <div class="page-faa-charts__tags">
            <span
              class="page-faa-charts__tag"
              :class="airport.twr === 'NON-ATCT' ? '' : 'page-faa-charts__tag--towered'"
            >{{ airport.twr === 'NON-ATCT' ? t('aviation.charts.nonTowered') : t('aviation.charts.towered') }}</span>
            <span class="page-faa-charts__tag" :class="airport.iap ? 'page-faa-charts__tag--iap' : ''">IAP {{ airport.iap }}</span>
          </div>
        </div>
        <div class="page-faa-charts__side">
          <template v-if="airport.d > 0">
            <div class="page-faa-charts__dist">{{ airport.d.toFixed(1) }} NM</div>
            <div class="page-faa-charts__brg">{{ String(airport.b).padStart(3, '0') }}°</div>
          </template>
          <div v-else class="page-faa-charts__dist">{{ t('aviation.charts.home') }}</div>
        </div>
      </router-link>
    </section>

    <div v-if="!groups.length" class="page-faa-charts__empty">{{ t('aviation.charts.noResults') }}</div>
  </div>
</template>