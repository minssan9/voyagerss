<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import ChartMapViewer from '../components/ChartMapViewer.vue'
import PositionSourcePanel from '../components/PositionSourcePanel.vue'
import RadioCapturePanel from '../components/RadioCapturePanel.vue'
import { analyzeChart, fetchChartPlate } from '../api/chart-plates'
import { chartPdfUrl, chartRasterUrl, fetchAirportCharts } from '../api/faa-charts'
import { useBrowserPosition } from '../composables/useBrowserPosition'
import { useRadioCapture } from '../composables/useRadioCapture'
import { useTrackerPosition } from '../composables/useTrackerPosition'
import { displayIdent, AIRPORTS } from '../utils/faa-charts'
import { hasGeoref, type ChartPlatePayload } from '../utils/chart-georef'
import { preferredChartCodeForPhase } from '../utils/flight-phase'
import { decodeChartQueryName } from '../utils/chart-query'
import {
  cachedChartCountForIdent,
  loadChartFromCache,
  loadChartFromCacheByIdentPdf,
  saveAirportCharts,
  saveChartToCache,
  saveFaaCycle,
} from '../utils/chart-offline-cache'

const { t, te } = useI18n()
const route = useRoute()

const ident = String(route.params.ident).toUpperCase()
const airport = AIRPORTS.find((a) => a.id === ident || a.icao === ident)
const faaIdent = airport?.id ?? ident

const pdf = String(route.query.pdf ?? '').toUpperCase()
const queryCycle = route.query.cycle ? String(route.query.cycle) : ''
const chartCode = route.query.code ? String(route.query.code) : ''
const chartName = decodeChartQueryName(route.query.name)

const plate = ref<ChartPlatePayload | null>(null)
const cycle = ref(queryCycle)
const isLoading = ref(true)
const hasError = ref(false)
const errorMessage = ref('')
const rasterReady = ref(false)
const fromOfflineCache = ref(false)
const offlineCount = ref(cachedChartCountForIdent(faaIdent))

const positionSource = ref<'geo' | 'tracker'>('geo')
const callsign = ref(faaIdent)
const radioEnabled = ref(false)
const radioRecord = ref(false)
const radioStt = ref(false)

const geoOn = computed(() => positionSource.value === 'geo')
const trackerOn = computed(() => positionSource.value === 'tracker')
const radioRecordActive = computed(() => radioEnabled.value && radioRecord.value)
const radioSttActive = computed(() => radioEnabled.value && radioStt.value)

const { position: geoPosition, error: geoError } = useBrowserPosition(geoOn)
const { latest: trackerLatest, trail, error: trackerError, ingest } = useTrackerPosition(trackerOn, callsign)
const { phase: radioPhase } = useRadioCapture(radioRecordActive, radioSttActive)

const suggestedCode = computed(() => preferredChartCodeForPhase(radioPhase.value))

const corners = computed(() => hasGeoref(plate.value))
const mapWidth = computed(() => plate.value?.width ?? 1000)
const mapHeight = computed(() => plate.value?.height ?? 1000)
const symbols = computed(() => plate.value?.symbols ?? [])

const rasterUrl = ref('')
let rasterObjectUrl: string | null = null

function releaseRasterUrl() {
  if (rasterObjectUrl) {
    URL.revokeObjectURL(rasterObjectUrl)
    rasterObjectUrl = null
  }
  rasterUrl.value = ''
}

const activePosition = computed(() => {
  if (positionSource.value === 'geo' && geoPosition.value) {
    return {
      lat: geoPosition.value.lat,
      lon: geoPosition.value.lon,
      heading: geoPosition.value.heading,
    }
  }
  if (positionSource.value === 'tracker' && trackerLatest.value) {
    return {
      lat: trackerLatest.value.lat,
      lon: trackerLatest.value.lon,
      heading: trackerLatest.value.heading,
    }
  }
  return null
})

const positionError = computed(() =>
  positionSource.value === 'geo' ? geoError.value : trackerError.value,
)

const chartTitle = computed(() => chartName || pdf)

const suggestedLabel = computed(() => {
  if (!radioEnabled.value || radioPhase.value === 'unknown' || !suggestedCode.value) return ''
  const key = `aviation.charts.groups.${suggestedCode.value}`
  const group = te(key) ? t(key) : suggestedCode.value
  return t('aviation.charts.overlay.suggestChart', { code: suggestedCode.value, group })
})

async function fetchRasterBlob(url: string): Promise<Blob | null> {
  try {
    const res = await fetch(url, { credentials: 'include' })
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.size) return null
    return blob
  } catch {
    return null
  }
}

function applyCached(record: Awaited<ReturnType<typeof loadChartFromCache>>) {
  if (!record) return false
  releaseRasterUrl()
  rasterObjectUrl = URL.createObjectURL(record.raster)
  rasterUrl.value = rasterObjectUrl
  plate.value = record.plate
  cycle.value = record.plate.cycle || cycle.value
  fromOfflineCache.value = true
  rasterReady.value = true
  return true
}

async function ensureRaster(data: ChartPlatePayload) {
  rasterReady.value = false
  fromOfflineCache.value = false
  releaseRasterUrl()
  const url = chartRasterUrl(data.cycle, data.pdf)
  const blob = await fetchRasterBlob(url)
  if (blob) {
    rasterObjectUrl = URL.createObjectURL(blob)
    rasterUrl.value = rasterObjectUrl
    rasterReady.value = true
    const pdfUrl = chartPdfUrl(data.cycle, data.pdf)
    const pdfBlob = await fetchRasterBlob(pdfUrl)
    void saveChartToCache({
      ident: faaIdent,
      cycle: data.cycle,
      pdf: data.pdf,
      code: chartCode || data.code || '',
      name: chartTitle.value,
      plate: data,
      raster: blob,
      pdfBlob: pdfBlob ?? undefined,
    }).then(() => {
      offlineCount.value = cachedChartCountForIdent(faaIdent)
    })
    return
  }
  let cached = await loadChartFromCache(data.cycle, data.pdf)
  if (!applyCached(cached)) {
    cached = await loadChartFromCacheByIdentPdf(faaIdent, data.pdf)
    if (applyCached(cached)) return
  } else {
    return
  }
  hasError.value = true
  errorMessage.value = t('aviation.charts.overlay.rasterLoadError')
}

async function loadPlate() {
  if (!pdf) {
    hasError.value = true
    errorMessage.value = t('aviation.charts.overlay.missingPdf')
    isLoading.value = false
    rasterReady.value = false
    return
  }
  isLoading.value = true
  hasError.value = false
  errorMessage.value = ''
  rasterReady.value = false
  releaseRasterUrl()
  try {
    if (!cycle.value) {
      try {
        const airportData = await fetchAirportCharts(faaIdent)
        cycle.value = airportData.cycle
        saveAirportCharts(faaIdent, airportData)
        saveFaaCycle(airportData)
      } catch {
        const cached = await loadChartFromCacheByIdentPdf(faaIdent, pdf)
        if (cached) {
          if (applyCached(cached)) {
            isLoading.value = false
            return
          }
        }
        throw new Error(t('aviation.charts.loadError'))
      }
    }
    let data: ChartPlatePayload | null = null
    try {
      data = await fetchChartPlate(cycle.value, pdf)
      if (!data || data.status !== 'READY') {
        data = await analyzeChart(cycle.value, pdf, faaIdent, chartCode || undefined)
      }
    } catch {
      let cached = await loadChartFromCache(cycle.value, pdf)
      if (!cached) cached = await loadChartFromCacheByIdentPdf(faaIdent, pdf)
      if (applyCached(cached)) {
        isLoading.value = false
        return
      }
      throw new Error(t('aviation.charts.loadError'))
    }
    plate.value = data
    if (data.status !== 'READY') {
      hasError.value = true
      errorMessage.value = t('aviation.charts.loadError')
      return
    }
    await ensureRaster(data)
  } catch (e: unknown) {
    hasError.value = true
    errorMessage.value = e instanceof Error ? e.message : t('aviation.charts.loadError')
  } finally {
    isLoading.value = false
  }
}

function onRasterError() {
  if (fromOfflineCache.value) return
  hasError.value = true
  rasterReady.value = false
  errorMessage.value = t('aviation.charts.overlay.rasterLoadError')
  releaseRasterUrl()
}

let lastIngestTs = 0
watch(
  [geoPosition, geoOn],
  ([pos, on]) => {
    if (!on || !pos) return
    const now = Date.now()
    if (now - lastIngestTs < 4000) return
    lastIngestTs = now
    void ingest({
      source: 'geo',
      lat: pos.lat,
      lon: pos.lon,
      heading: pos.heading,
      callsign: callsign.value.trim() || faaIdent,
    }).catch(() => {})
  },
  { deep: true },
)

onMounted(() => void loadPlate())
onUnmounted(() => releaseRasterUrl())
</script>

<template>
  <div class="page-faa-overlay">
    <header class="page-faa-overlay__header">
      <router-link
        :to="{ name: 'aviation-chart-airport', params: { ident: faaIdent } }"
        class="page-faa-charts__back"
      >
        <q-icon name="arrow_back" /> {{ t('aviation.charts.back') }}
      </router-link>
      <div class="page-faa-overlay__title">
        <span class="page-faa-overlay__ident">{{ airport ? displayIdent(airport) : ident }}</span>
        {{ chartTitle }}
      </div>
      <div v-if="plate" class="page-faa-overlay__meta">
        d-TPP {{ plate.cycle }} · {{ plate.pdf }}
        <span v-if="fromOfflineCache" class="page-faa-charts__offline-badge">{{
          t('aviation.charts.overlay.fromCache')
        }}</span>
        <span v-if="offlineCount > 0" class="page-faa-charts__offline-badge page-faa-charts__offline-badge--muted">
          {{ t('aviation.charts.offline.cachedCount', { count: offlineCount }) }}
        </span>
        <span v-if="!corners" class="page-faa-overlay__badge">{{ t('aviation.charts.overlay.noGeoref') }}</span>
      </div>
    </header>

    <div v-if="isLoading" class="page-faa-charts__status">
      <q-spinner size="28px" color="primary" />
      <div>{{ t('aviation.charts.overlay.loading') }}</div>
    </div>
    <div v-else-if="hasError" class="page-faa-charts__status">
      <div>{{ errorMessage || t('aviation.charts.loadError') }}</div>
      <q-btn unelevated no-caps color="primary" :label="t('aviation.charts.retry')" @click="loadPlate" />
    </div>
    <template v-else-if="plate && rasterReady && rasterUrl">
      <ChartMapViewer
        :raster-url="rasterUrl"
        :width="mapWidth"
        :height="mapHeight"
        :corners="corners"
        :symbols="symbols"
        :position="activePosition"
        :trail="trail"
        @raster-error="onRasterError"
      />

      <div class="page-faa-overlay__panels">
        <PositionSourcePanel v-model:source="positionSource" v-model:callsign="callsign" />
        <RadioCapturePanel
          v-model:enabled="radioEnabled"
          v-model:record-audio="radioRecord"
          v-model:speech-to-text="radioStt"
          :phase="radioPhase"
        />
        <div v-if="suggestedLabel" class="page-faa-overlay__suggest">{{ suggestedLabel }}</div>
        <div v-if="positionError" class="page-faa-overlay__error">{{ positionError }}</div>
      </div>
    </template>
  </div>
</template>