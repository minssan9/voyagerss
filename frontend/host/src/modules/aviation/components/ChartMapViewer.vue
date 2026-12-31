<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import 'leaflet/dist/leaflet.css'
import L, { type LayerGroup, type Map as LMap } from 'leaflet'
import type { FlightTrackPoint } from '../api/flight-track'
import {
  type ChartGeorefCorner,
  type ChartPlateSymbol,
  latLngBoundsFromCorners,
  pxToLatLng,
} from '../utils/chart-georef'

const { t } = useI18n()

const props = defineProps<{
  rasterUrl: string
  width: number
  height: number
  corners: ChartGeorefCorner[] | null
  symbols: ChartPlateSymbol[]
  position: { lat: number; lon: number; heading?: number } | null
  trail: FlightTrackPoint[]
}>()

const emit = defineEmits<{
  rasterError: []
}>()

const mapRoot = ref<HTMLElement | null>(null)
const mapInitError = ref('')
let map: LMap | null = null
let baseTiles: L.TileLayer | null = null
let chartLayer: L.ImageOverlay | null = null
let symbolLayer: LayerGroup | null = null
let trailLayer: L.Polyline | null = null
let aircraftLayer: LayerGroup | null = null
let rasterErrorHandler: (() => void) | null = null
let resizeObserver: ResizeObserver | null = null

function aircraftIcon(heading?: number) {
  const deg = heading ?? 0
  return L.divIcon({
    className: 'faa-overlay-aircraft-wrap',
    html: `<div class="faa-overlay-aircraft" style="transform:rotate(${deg}deg)">
      <span class="faa-overlay-aircraft__nose"></span>
      <span class="faa-overlay-aircraft__wing"></span>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function destroyMap() {
  if (chartLayer && rasterErrorHandler) {
    const el = chartLayer.getElement() as HTMLImageElement | undefined
    el?.removeEventListener('error', rasterErrorHandler)
  }
  rasterErrorHandler = null
  chartLayer = null
  baseTiles = null
  symbolLayer = null
  trailLayer = null
  aircraftLayer = null
  if (map) {
    map.remove()
    map = null
  }
}

function invalidateWhenSized() {
  if (!map || !mapRoot.value) return
  if (mapRoot.value.offsetWidth > 0 && mapRoot.value.offsetHeight > 0) {
    map.invalidateSize()
    return
  }
  requestAnimationFrame(() => map?.invalidateSize())
}

function bindRasterError(overlay: L.ImageOverlay) {
  if (rasterErrorHandler) {
    const prev = chartLayer?.getElement() as HTMLImageElement | undefined
    prev?.removeEventListener('error', rasterErrorHandler)
  }
  rasterErrorHandler = () => emit('rasterError')
  const el = overlay.getElement() as HTMLImageElement | undefined
  el?.addEventListener('error', rasterErrorHandler, { once: true })
}

function initMap() {
  mapInitError.value = ''
  if (!mapRoot.value) return
  const url = props.rasterUrl?.trim()
  if (!url) {
    destroyMap()
    return
  }
  destroyMap()
  try {
    const geo = !!props.corners?.length
    if (geo) {
      const bounds = latLngBoundsFromCorners(props.corners!)
      map = L.map(mapRoot.value, { zoomControl: true })
      baseTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map)
      chartLayer = L.imageOverlay(url, bounds, { opacity: 0.92, interactive: false }).addTo(map)
      bindRasterError(chartLayer)
      map.fitBounds(bounds, { padding: [12, 12] })
    } else {
      const pxBounds: L.LatLngBoundsExpression = [
        [0, 0],
        [props.height, props.width],
      ]
      map = L.map(mapRoot.value, { crs: L.CRS.Simple, minZoom: -3, zoomControl: true })
      chartLayer = L.imageOverlay(url, pxBounds, { interactive: false }).addTo(map)
      bindRasterError(chartLayer)
      map.fitBounds(pxBounds)
    }
    symbolLayer = L.layerGroup().addTo(map)
    aircraftLayer = L.layerGroup().addTo(map)
    redrawSymbols()
    redrawTrail()
    redrawAircraft()
    invalidateWhenSized()
  } catch (e: unknown) {
    destroyMap()
    mapInitError.value = e instanceof Error ? e.message : t('aviation.charts.overlay.mapInitError')
  }
}

function redrawSymbols() {
  if (!map || !symbolLayer) return
  symbolLayer.clearLayers()
  const geo = !!props.corners?.length
  for (const sym of props.symbols) {
    let lat: number
    let lng: number
    if (geo) {
      const ll =
        sym.lat != null && sym.lon != null && Number.isFinite(Number(sym.lat))
          ? { lat: Number(sym.lat), lon: Number(sym.lon) }
          : pxToLatLng(sym.pxX, sym.pxY, props.corners!, props.width, props.height)
      if (!ll || !Number.isFinite(ll.lat)) continue
      lat = ll.lat
      lng = ll.lon
    } else {
      lat = sym.pxY
      lng = sym.pxX
    }
    const marker = L.circleMarker([lat, lng], {
      radius: 5,
      color: '#118ab2',
      weight: 2,
      fillColor: '#06d6a0',
      fillOpacity: 0.85,
    })
    marker.bindTooltip(sym.label, { permanent: false, direction: 'top', className: 'faa-overlay-symbol-tip' })
    marker.addTo(symbolLayer)
  }
}

function redrawTrail() {
  if (!map) return
  if (trailLayer) {
    trailLayer.remove()
    trailLayer = null
  }
  if (!props.corners?.length || !props.trail.length) return
  const geoPts = props.trail.map((p) => [p.lat, p.lon] as [number, number])
  trailLayer = L.polyline(geoPts, { color: '#ffd166', weight: 3, opacity: 0.85 }).addTo(map)
}

function redrawAircraft() {
  if (!map || !aircraftLayer) return
  aircraftLayer.clearLayers()
  const pos = props.position
  if (!pos || !props.corners?.length) return
  L.marker([pos.lat, pos.lon], { icon: aircraftIcon(pos.heading), zIndexOffset: 1000 }).addTo(aircraftLayer)
}

watch(
  () => [props.rasterUrl, props.width, props.height, props.corners],
  () => initMap(),
  { deep: true },
)

watch(
  () => props.symbols,
  () => redrawSymbols(),
  { deep: true },
)

watch(
  () => props.trail,
  () => redrawTrail(),
  { deep: true },
)

watch(
  () => props.position,
  () => redrawAircraft(),
  { deep: true },
)

onMounted(async () => {
  await nextTick()
  if (mapRoot.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => invalidateWhenSized())
    resizeObserver.observe(mapRoot.value)
  }
  initMap()
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  destroyMap()
})
</script>

<template>
  <div class="faa-overlay-map-wrap">
    <div v-if="mapInitError" class="faa-overlay-map__error">{{ mapInitError }}</div>
    <div
      ref="mapRoot"
      class="faa-overlay-map"
      role="application"
      :aria-label="t('aviation.charts.overlay.mapLabel')"
    />
  </div>
</template>