<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { fetchFaaCycle, type FaaCycle } from '../api/faa-charts'
import { AIRPORTS, displayIdent, filterAirports, groupByDistance } from '../utils/faa-charts'
import { query, stateFilter } from './chart-browser-state'

const { t } = useI18n()

const cycle = ref<FaaCycle>()
const groups = computed(() => groupByDistance(filterAirports(AIRPORTS, query.value ?? '', stateFilter.value)))
const stateOptions = computed(() => [
  { label: t('aviation.charts.allStates'), value: '' },
  { label: 'GA', value: 'GA' },
  { label: 'AL', value: 'AL' }
])

onMounted(async () => {
  try {
    cycle.value = await fetchFaaCycle()
  } catch {
    // cycle badge is informational; the list works from seed data alone
  }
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
