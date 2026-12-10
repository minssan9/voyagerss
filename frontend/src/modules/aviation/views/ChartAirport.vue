<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { chartPdfUrl, fetchAirportCharts, type FaaAirportCharts } from '../api/faa-charts'
import {
  AIRPORTS,
  chartSupplementUrl,
  displayIdent,
  dtppSearchUrl,
  groupCharts,
  sectionalUrl,
  sectionalsFor,
} from '../utils/faa-charts'
import {
  airportChartsFromOverlayCache,
  cachedChartCountForIdent,
  getCachedPdfObjectUrl,
  isChartOverlayCached,
  isChartPdfBlobCached,
  loadAirportCharts,
  revokeCachedPdfObjectUrl,
  saveAirportCharts,
  saveFaaCycle,
} from '../utils/chart-offline-cache'

const { t, te } = useI18n()
const route = useRoute()

const ident = String(route.params.ident).toUpperCase()
const airport = AIRPORTS.find((a) => a.id === ident || a.icao === ident)
const faaIdent = airport?.id ?? ident

const data = ref<FaaAirportCharts>()
const isLoading = ref(true)
const hasError = ref(false)
const fromOffline = ref(false)
const offlineCount = ref(cachedChartCountForIdent(faaIdent))

const chartGroups = computed(() => groupCharts(data.value?.charts ?? []))
const sectionals = computed(() => (airport ? sectionalsFor(airport) : []))
const iapCount = computed(() => {
  if (airport?.iap != null) return airport.iap
  return (data.value?.charts ?? []).filter((c) => c.code === 'IAP').length
})

const formatZ = (iso: string) => {
  if (!iso) return '—'
  return `${iso.slice(0, 10)} ${iso.slice(11, 13)}${iso.slice(14, 16)}Z`
}
const groupLabel = (code: string) => (te(`aviation.charts.groups.${code}`) ? t(`aviation.charts.groups.${code}`) : code)

function chartOverlayCached(cycle: string, pdf: string) {
  return isChartOverlayCached(cycle, pdf)
}

function chartPdfBlobCached(cycle: string, pdf: string) {
  return isChartPdfBlobCached(cycle, pdf, faaIdent)
}

function useOnlinePdf() {
  return navigator.onLine && !fromOffline.value
}

async function openChartPdf(cycle: string, pdf: string) {
  if (useOnlinePdf()) {
    window.open(chartPdfUrl(cycle, pdf), '_blank', 'noopener')
    return
  }
  const url = await getCachedPdfObjectUrl(cycle, pdf, faaIdent)
  if (!url) return
  window.open(url, '_blank', 'noopener')
  window.setTimeout(() => revokeCachedPdfObjectUrl(url), 60_000)
}

function applyAirportData(payload: FaaAirportCharts, offline: boolean) {
  data.value = payload
  fromOffline.value = offline
  hasError.value = false
}

async function load() {
  isLoading.value = true
  hasError.value = false
  try {
    const payload = await fetchAirportCharts(faaIdent)
    applyAirportData(payload, false)
    saveAirportCharts(faaIdent, payload)
    saveFaaCycle(payload)
  } catch {
    const cached =
      loadAirportCharts(faaIdent) ?? airportChartsFromOverlayCache(faaIdent)
    if (cached) {
      applyAirportData(cached, true)
    } else {
      hasError.value = true
      data.value = undefined
    }
  } finally {
    isLoading.value = false
    offlineCount.value = cachedChartCountForIdent(faaIdent)
  }
}

onMounted(load)
</script>

<template>
  <div class="page-faa-charts">
    <header class="page-faa-charts__header">
      <router-link :to="{ name: 'aviation-charts' }" class="page-faa-charts__back">
        <q-icon name="arrow_back" /> {{ t('aviation.charts.back') }}
      </router-link>
      <div class="page-faa-charts__title">
        {{ airport ? displayIdent(airport) : ident }}
        <span v-if="fromOffline" class="page-faa-charts__offline-badge">
          {{ t('aviation.charts.offline.fromCache') }}
        </span>
        <span v-if="offlineCount > 0" class="page-faa-charts__offline-badge page-faa-charts__offline-badge--muted">
          {{ t('aviation.charts.offline.cachedCount', { count: offlineCount }) }}
        </span>
      </div>
    </header>

    <section v-if="airport" class="page-faa-charts__ad">
      <div class="page-faa-charts__ad-name">{{ airport.name }}</div>
      <dl class="page-faa-charts__ad-grid">
        <dt>{{ t('aviation.charts.ad.location') }}</dt>
        <dd>{{ airport.city }}, {{ airport.st }}</dd>
        <dt>{{ t('aviation.charts.ad.elevation') }}</dt>
        <dd>{{ airport.elev }}′</dd>
        <dt>{{ t('aviation.charts.ad.runway') }}</dt>
        <dd>{{ airport.rwy[1] }} · {{ airport.rwy[0] }}′ {{ airport.rwy[2] }}</dd>
        <dt>{{ t('aviation.charts.ad.tower') }}</dt>
        <dd>{{ airport.twr }}</dd>
        <dt>{{ t('aviation.charts.ad.fuel') }}</dt>
        <dd>{{ airport.fuel || '—' }}</dd>
        <dt>{{ t('aviation.charts.ad.fromKlgc') }}</dt>
        <dd>{{ airport.d.toFixed(1) }} NM / {{ String(airport.b).padStart(3, '0') }}°</dd>
        <dt>{{ t('aviation.charts.ad.iap') }}</dt>
        <dd>{{ iapCount }}</dd>
      </dl>
    </section>
    <section v-else class="page-faa-charts__ad page-faa-charts__ad--missing">
      <div class="page-faa-charts__ad-name">{{ ident }}</div>
      <p class="page-faa-charts__ad-note">{{ t('aviation.charts.ad.seedUnavailable') }}</p>
    </section>

    <div v-if="data" class="page-faa-charts__cycle-info">
      d-TPP {{ data.cycle }} · {{ formatZ(data.effective) }} ~ {{ formatZ(data.nextEffective) }}
    </div>

    <div v-if="isLoading" class="page-faa-charts__status">
      <q-spinner size="28px" color="primary" />
      <div>{{ t('aviation.charts.loading') }}</div>
    </div>
    <div v-else-if="hasError" class="page-faa-charts__status">
      <div>{{ t('aviation.charts.loadError') }}</div>
      <q-btn unelevated no-caps color="primary" :label="t('aviation.charts.retry')" @click="load" />
    </div>
    <div v-else-if="!chartGroups.length" class="page-faa-charts__status">{{ t('aviation.charts.noCharts') }}</div>

    <section v-for="group in chartGroups" :key="group.code" class="page-faa-charts__band">
      <div class="page-faa-charts__band-title">{{ groupLabel(group.code) }}</div>
      <div v-for="chart in group.charts" :key="chart.pdf + chart.name" class="page-faa-charts__chart">
        <a
          v-if="useOnlinePdf()"
          :href="chartPdfUrl(data!.cycle, chart.pdf)"
          target="_blank"
          rel="noopener"
          class="page-faa-charts__chart-name"
        ><q-icon name="picture_as_pdf" /> {{ chart.name }}</a>
        <button
          v-else-if="chartPdfBlobCached(data!.cycle, chart.pdf)"
          type="button"
          class="page-faa-charts__chart-name page-faa-charts__chart-name--btn"
          @click="openChartPdf(data!.cycle, chart.pdf)"
        >
          <q-icon name="picture_as_pdf" /> {{ chart.name }}
        </button>
        <span
          v-else
          class="page-faa-charts__chart-name page-faa-charts__chart-name--disabled"
          :title="t('aviation.charts.offline.pdfUnavailable')"
        >
          <q-icon name="picture_as_pdf" /> {{ chart.name }}
        </span>
        <span
          v-if="chartOverlayCached(data!.cycle, chart.pdf)"
          class="page-faa-charts__chart-cached"
        >{{ t('aviation.charts.offline.rowCached') }}</span>
        <router-link
          :to="{
            name: 'aviation-chart-overlay',
            params: { ident: faaIdent },
            query: { pdf: chart.pdf, cycle: data!.cycle, code: chart.code, name: chart.name },
          }"
          class="page-faa-charts__overlay-link"
          :aria-label="`${t('aviation.charts.overlay.open')} ${chart.name}`"
        >
          <q-icon name="layers" />
        </router-link>
        <q-btn
          v-if="useOnlinePdf()"
          flat
          dense
          round
          icon="download"
          color="primary"
          :href="chartPdfUrl(data!.cycle, chart.pdf, true)"
          :aria-label="`${t('aviation.charts.download')} ${chart.name}`"
        />
        <q-btn
          v-else-if="chartPdfBlobCached(data!.cycle, chart.pdf)"
          flat
          dense
          round
          icon="download"
          color="primary"
          :aria-label="`${t('aviation.charts.download')} ${chart.name}`"
          @click="openChartPdf(data!.cycle, chart.pdf)"
        />
      </div>
    </section>

    <section class="page-faa-charts__band">
      <div class="page-faa-charts__band-title">{{ t('aviation.charts.references') }}</div>
      <template v-if="data && !fromOffline">
        <a class="page-faa-charts__link" :href="chartSupplementUrl(faaIdent, data.supplementCycle)" target="_blank" rel="noopener">
          <q-icon name="menu_book" /> Chart Supplement ({{ data.vfrEdition }})
        </a>
        <a class="page-faa-charts__link" :href="dtppSearchUrl(faaIdent, data.cycle)" target="_blank" rel="noopener">
          <q-icon name="travel_explore" /> FAA d-TPP {{ t('aviation.charts.searchPage') }}
        </a>
        <div v-for="name in sectionals" :key="name" class="page-faa-charts__link">
          <q-icon name="map" /> {{ name.replace('_', ' ') }} Sectional
          <a :href="sectionalUrl(name, data.vfrEdition, 'pdf')" target="_blank" rel="noopener">PDF</a>
          <a :href="sectionalUrl(name, data.vfrEdition, 'zip')">GeoTIFF</a>
        </div>
      </template>
      <a
        class="page-faa-charts__link"
        href="https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/vfr/"
        target="_blank"
        rel="noopener"
      >
        <q-icon name="public" /> FAA VFR Raster Charts
      </a>
    </section>
  </div>
</template>