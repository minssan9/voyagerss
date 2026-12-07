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
  sectionalsFor
} from '../utils/faa-charts'

const { t, te } = useI18n()
const route = useRoute()

const ident = String(route.params.ident).toUpperCase()
const airport = AIRPORTS.find((a) => a.id === ident || a.icao === ident)
const faaIdent = airport?.id ?? ident

const data = ref<FaaAirportCharts>()
const isLoading = ref(true)
const hasError = ref(false)

const chartGroups = computed(() => groupCharts(data.value?.charts ?? []))
const sectionals = computed(() => (airport ? sectionalsFor(airport) : []))
const formatZ = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 13)}${iso.slice(14, 16)}Z`
const groupLabel = (code: string) => (te(`aviation.charts.groups.${code}`) ? t(`aviation.charts.groups.${code}`) : code)

async function load() {
  isLoading.value = true
  hasError.value = false
  try {
    data.value = await fetchAirportCharts(faaIdent)
  } catch {
    hasError.value = true
  } finally {
    isLoading.value = false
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
        <span v-if="airport" class="page-faa-charts__title-name">{{ airport.name }}</span>
      </div>
      <div v-if="airport" class="page-faa-charts__subtitle">
        {{ airport.city }}, {{ airport.st }} · {{ airport.d.toFixed(1) }} NM / {{ String(airport.b).padStart(3, '0') }}° ·
        ELEV {{ airport.elev }}′ · RWY {{ airport.rwy[1] }} {{ airport.rwy[0] }}′ {{ airport.rwy[2] }} · {{ airport.twr }}
        <template v-if="airport.fuel"> · {{ airport.fuel }}</template>
      </div>
    </header>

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
          :href="chartPdfUrl(data!.cycle, chart.pdf)"
          target="_blank"
          rel="noopener"
          class="page-faa-charts__chart-name"
        ><q-icon name="picture_as_pdf" /> {{ chart.name }}</a>
        <q-btn
          flat
          dense
          round
          icon="download"
          color="primary"
          :href="chartPdfUrl(data!.cycle, chart.pdf, true)"
          :aria-label="`${t('aviation.charts.download')} ${chart.name}`"
        />
      </div>
    </section>

    <section class="page-faa-charts__band">
      <div class="page-faa-charts__band-title">{{ t('aviation.charts.references') }}</div>
      <template v-if="data">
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
