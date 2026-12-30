<template>
  <q-page class="invest-page" data-testid="invest-dashboard">
    <div class="invest-page__container">
      <!-- Header -->
      <header class="invest-page__header">
        <div>
          <h1 class="invest-page__title">{{ t('invest.dashboard.title') }}</h1>
          <p class="invest-page__subtitle">{{ t('invest.dashboard.subtitle') }}</p>
        </div>
        <div class="invest-page__actions">
          <q-btn
            outline
            no-caps
            icon="tune"
            :label="t('invest.dashboard.manageIndicators')"
            @click="router.push('/invest/indicators')"
          />
          <q-btn
            color="primary"
            unelevated
            no-caps
            icon="refresh"
            :label="t('invest.dashboard.refresh')"
            :loading="store.isLoadingSeries"
            @click="loadSeries"
          />
        </div>
      </header>

      <!-- Main Chart Panel -->
      <section class="invest-panel">
        <!-- Controls Row -->
        <div class="invest-controls">
          <!-- Category Filter -->
          <div class="invest-controls__group">
            <q-btn-toggle
              v-model="selectedCategory"
              unelevated
              no-caps
              dense
              toggle-color="primary"
              :options="categoryOptions"
              @update:model-value="loadSeries"
            />
          </div>

          <!-- Range & Basis Controls -->
          <div class="invest-controls__group">
            <q-btn-toggle
              v-model="selectedRange"
              unelevated
              no-caps
              dense
              toggle-color="primary"
              :options="rangeOptions"
              @update:model-value="loadSeries"
            />
            <q-btn-toggle
              v-model="selectedBasis"
              outline
              no-caps
              dense
              toggle-color="secondary"
              :options="basisOptions"
              @update:model-value="loadSeries"
            />
          </div>
        </div>

        <!-- Per-Indicator Visibility Toggle Chips -->
        <div v-if="seriesList.length > 0" class="invest-toggle-chips">
          <button
            v-for="item in seriesList"
            :key="item.code"
            type="button"
            :class="[
              'invest-series-chip',
              { 'invest-series-chip--muted': !visibleCodes.includes(item.code) },
            ]"
            @click="toggleCode(item.code)"
          >
            <span class="invest-series-chip__dot" :style="{ backgroundColor: item.color }" />
            <span>{{ item.name }}</span>
            <span v-if="item.latestPercentile !== null" class="invest-series-chip__pct">
              {{ item.latestPercentile.toFixed(0) }}%
            </span>
          </button>

          <q-btn flat dense no-caps size="sm" :label="t('invest.dashboard.showAll')" @click="showAll" />
          <q-btn flat dense no-caps size="sm" :label="t('invest.dashboard.hideAll')" @click="hideAll" />
        </div>

        <q-linear-progress v-if="store.isLoadingSeries" indeterminate color="primary" class="q-mb-sm" />

        <MacroPercentileChart
          :dates="dates"
          :series="seriesList"
          :visible-codes="visibleCodes"
          :empty-text="t('invest.dashboard.emptyChart')"
        />

        <div v-if="dates.length === 0 && !store.isLoadingSeries" class="text-center q-mt-md">
          <q-btn
            color="primary"
            unelevated
            no-caps
            icon="sync"
            :label="t('invest.dashboard.goToSync')"
            @click="router.push('/invest/indicators')"
          />
        </div>

        <div v-if="methodologyNote" class="invest-methodology">
          <q-icon name="info" size="16px" class="q-mr-xs" />
          {{ methodologyNote }}
          <span v-if="seriesData?.startDate && seriesData?.endDate" class="q-ml-sm text-weight-medium">
            ({{ seriesData.startDate }} ~ {{ seriesData.endDate }})
          </span>
        </div>
      </section>

      <!-- Snapshot Summary Table -->
      <section v-if="seriesList.length > 0" class="invest-panel">
        <div class="lp-card__header">
          <span class="lp-card__title">{{ t('invest.dashboard.tableTitle') }}</span>
        </div>
        <q-table
          flat
          dense
          :rows="seriesList"
          :columns="tableColumns"
          row-key="code"
          :pagination="{ rowsPerPage: 20 }"
          hide-bottom
        >
          <template #body-cell-name="props">
            <q-td :props="props">
              <span class="invest-color-swatch" :style="{ backgroundColor: props.row.color }" />
              <strong>{{ props.row.name }}</strong>
              <span class="text-caption text-grey-6 q-ml-xs">{{ props.row.code }}</span>
            </q-td>
          </template>

          <template #body-cell-category="props">
            <q-td :props="props">
              <q-badge outline color="primary" :label="categoryLabel(props.row.category)" />
            </q-td>
          </template>

          <template #body-cell-frequency="props">
            <q-td :props="props">{{ frequencyLabel(props.row.frequency) }}</q-td>
          </template>

          <template #body-cell-latestValue="props">
            <q-td :props="props" class="invest-mono">
              {{ formatValue(props.row.latestValue) }}
              <span v-if="props.row.unit" class="text-caption text-grey-6">{{ props.row.unit }}</span>
            </q-td>
          </template>

          <template #body-cell-latestPercentile="props">
            <q-td :props="props">
              <div class="row items-center no-wrap q-gutter-sm">
                <q-linear-progress
                  :value="(props.row.latestPercentile ?? 0) / 100"
                  :style="{ width: '80px', color: props.row.color }"
                  rounded
                  size="8px"
                />
                <span class="invest-mono text-weight-bold">
                  {{ props.row.latestPercentile !== null ? `${props.row.latestPercentile.toFixed(1)}%` : '-' }}
                </span>
              </div>
            </q-td>
          </template>

          <template #body-cell-minMax="props">
            <q-td :props="props" class="invest-mono">
              {{ formatValue(props.row.minValue) }} ~ {{ formatValue(props.row.maxValue) }}
            </q-td>
          </template>
        </q-table>
      </section>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useInvestStore } from '../store/store-invest'
import type { InvestRange, PercentileBasis } from '../api/api-invest'
import MacroPercentileChart from '../components/MacroPercentileChart.vue'

const route = useRoute()
const router = useRouter()
const { t, te } = useI18n()
const $q = useQuasar()
const store = useInvestStore()

const selectedRange = ref<InvestRange>('1Y')
const selectedBasis = ref<PercentileBasis>('WINDOW')
const selectedCategory = ref<string>('ALL')
const visibleCodes = ref<string[]>([])
const hasUserCustomizedVisibility = ref(false)

const seriesData = computed(() => store.dashboardSeries)
const dates = computed(() => seriesData.value?.dates ?? [])
const seriesList = computed(() => seriesData.value?.series ?? [])
const methodologyNote = computed(() => seriesData.value?.methodology?.note ?? '')

const rangeOptions: Array<{ label: string; value: InvestRange }> = [
  { label: '3M', value: '3M' },
  { label: '6M', value: '6M' },
  { label: '1Y', value: '1Y' },
  { label: '3Y', value: '3Y' },
  { label: '5Y', value: '5Y' },
  { label: 'ALL', value: 'ALL' },
]

const basisOptions = computed(() => [
  { label: t('invest.dashboard.basisWindow'), value: 'WINDOW' as PercentileBasis },
  { label: t('invest.dashboard.basisAll'), value: 'ALL' as PercentileBasis },
])

const categoryOptions = computed(() => [
  { label: t('invest.dashboard.categoryAll'), value: 'ALL' },
  { label: t('invest.categories.COMMODITY'), value: 'COMMODITY' },
  { label: t('invest.categories.MONEY_SUPPLY'), value: 'MONEY_SUPPLY' },
  { label: t('invest.categories.EQUITY_INDEX'), value: 'EQUITY_INDEX' },
])

const tableColumns = computed(() => [
  { name: 'name', label: t('invest.dashboard.columns.indicator'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'category', label: t('invest.dashboard.columns.category'), field: 'category', align: 'left' as const },
  { name: 'frequency', label: t('invest.dashboard.columns.frequency'), field: 'frequency', align: 'center' as const },
  { name: 'latestDate', label: t('invest.dashboard.columns.latestDate'), field: 'latestDate', align: 'center' as const },
  { name: 'latestValue', label: t('invest.dashboard.columns.latestValue'), field: 'latestValue', align: 'right' as const },
  { name: 'latestPercentile', label: t('invest.dashboard.columns.percentile'), field: 'latestPercentile', align: 'left' as const, sortable: true },
  { name: 'minMax', label: t('invest.dashboard.columns.minMax'), field: 'minValue', align: 'right' as const },
])

function categoryLabel(cat: string): string {
  const key = `invest.categories.${cat}`
  return te(key) ? t(key) : cat
}

function frequencyLabel(freq: string): string {
  const key = `invest.frequencies.${freq}`
  return te(key) ? t(key) : freq
}

function formatValue(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '-'
  const abs = Math.abs(val)
  const maximumFractionDigits = abs >= 1000 ? 1 : abs >= 10 ? 2 : 3
  return new Intl.NumberFormat(undefined, { maximumFractionDigits }).format(val)
}

function toggleCode(code: string) {
  hasUserCustomizedVisibility.value = true
  if (visibleCodes.value.includes(code)) {
    visibleCodes.value = visibleCodes.value.filter((c) => c !== code)
  } else {
    visibleCodes.value = [...visibleCodes.value, code]
  }
}

function showAll() {
  hasUserCustomizedVisibility.value = true
  visibleCodes.value = seriesList.value.map((s) => s.code)
}

function hideAll() {
  hasUserCustomizedVisibility.value = true
  visibleCodes.value = []
}

async function loadSeries() {
  try {
    await store.fetchDashboardSeries({
      range: selectedRange.value,
      category: selectedCategory.value,
      basis: selectedBasis.value,
    })
    const availableCodes = (store.dashboardSeries?.series ?? []).map((s) => s.code)
    if (!hasUserCustomizedVisibility.value) {
      const focusCode = typeof route.query.code === 'string' ? route.query.code.toUpperCase() : ''
      if (focusCode && availableCodes.includes(focusCode)) {
        visibleCodes.value = [focusCode]
      } else {
        visibleCodes.value = availableCodes
      }
    } else {
      const filtered = visibleCodes.value.filter((c) => availableCodes.includes(c))
      visibleCodes.value = filtered.length > 0 ? filtered : availableCodes
    }
  } catch (err: any) {
    $q.notify({
      type: 'negative',
      message: err?.message || t('invest.indicators.notify.loadFailed'),
    })
  }
}

onMounted(() => {
  void loadSeries()
})
</script>
