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
              @update:model-value="handleCategoryFilterChange"
            />
          </div>

          <!-- Range, Basis & Bulk Visibility Controls -->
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
            <div v-if="seriesList.length > 0" class="invest-bulk-actions">
              <q-btn flat dense no-caps size="sm" :label="t('invest.dashboard.showAll')" @click="showAll" />
              <q-btn flat dense no-caps size="sm" :label="t('invest.dashboard.hideAll')" @click="hideAll" />
            </div>
          </div>
        </div>

        <!-- Grouped Category Controls -->
        <div
          v-if="groupedSeries.length > 0"
          class="invest-category-groups"
          data-testid="invest-category-groups"
        >
          <div
            v-for="group in groupedSeries"
            :key="group.category"
            :class="[
              'invest-category-group',
              {
                'invest-category-group--solo': isGroupSolo(group.category),
                'invest-category-group--hovered': hoveredCategory === group.category,
              },
            ]"
            :data-testid="`invest-group-${group.category}`"
          >
            <div
              class="invest-category-group__header"
              @mouseenter="hoveredCategory = group.category"
              @mouseleave="hoveredCategory = null"
            >
              <div class="invest-category-group__title-wrap">
                <q-icon
                  :name="group.meta.icon"
                  size="16px"
                  class="invest-category-group__icon"
                  :style="{ color: $q.dark.isActive ? group.meta.accentDark : group.meta.accentLight }"
                />
                <span class="invest-category-group__title">{{ categoryLabel(group.category) }}</span>
                <span
                  class="invest-line-pattern-badge"
                  :title="patternLabel(group.meta.pattern)"
                >
                  <svg width="20" height="8" viewBox="0 0 20 8" aria-hidden="true">
                    <line
                      x1="1"
                      y1="4"
                      x2="19"
                      y2="4"
                      :stroke="$q.dark.isActive ? group.meta.accentDark : group.meta.accentLight"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      :stroke-dasharray="group.meta.svgDashArray || undefined"
                    />
                  </svg>
                  <span>{{ patternLabel(group.meta.pattern) }}</span>
                </span>
                <span class="invest-category-group__count">
                  {{ visibleCountInGroup(group.category) }}/{{ group.items.length }}
                </span>
              </div>

              <div class="invest-category-group__actions">
                <button
                  type="button"
                  class="invest-group-action-btn"
                  :data-testid="`invest-group-toggle-${group.category}`"
                  @click="toggleGroup(group.category)"
                >
                  {{
                    isGroupFullyVisible(group.category)
                      ? t('invest.dashboard.groupActions.deselectGroup')
                      : t('invest.dashboard.groupActions.selectGroup')
                  }}
                </button>
                <button
                  v-if="groupedSeries.length > 1"
                  type="button"
                  :class="[
                    'invest-group-action-btn',
                    { 'invest-group-action-btn--active': isGroupSolo(group.category) },
                  ]"
                  :data-testid="`invest-group-solo-${group.category}`"
                  @click="soloGroup(group.category)"
                >
                  {{
                    isGroupSolo(group.category)
                      ? t('invest.dashboard.groupActions.exitSolo')
                      : t('invest.dashboard.groupActions.soloGroup')
                  }}
                </button>
              </div>
            </div>

            <div class="invest-category-group__chips">
              <button
                v-for="item in group.items"
                :key="item.code"
                type="button"
                :class="[
                  'invest-series-chip',
                  {
                    'invest-series-chip--muted': !isCodeVisible(item.code),
                    'invest-series-chip--focused': isCodeHighlighted(item.code),
                    'invest-series-chip--dimmed': isCodeDimmed(item.code),
                  },
                ]"
                :data-testid="`invest-chip-${item.code}`"
                @click="toggleCode(item.code)"
                @mouseenter="uiHoveredCode = item.code"
                @mouseleave="uiHoveredCode = null"
              >
                <svg class="invest-series-chip__line" width="18" height="8" viewBox="0 0 18 8" aria-hidden="true">
                  <line
                    x1="1"
                    y1="4"
                    x2="17"
                    y2="4"
                    :stroke="seriesStyle(item).color"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    :stroke-dasharray="seriesStyle(item).svgDashArray || undefined"
                  />
                </svg>
                <span class="invest-series-chip__name">{{ item.name }}</span>
                <span v-if="item.latestPercentile !== null" class="invest-series-chip__pct">
                  {{ item.latestPercentile.toFixed(1) }}%
                </span>
                <span
                  v-if="extremeTagFor(item.code)"
                  :class="['invest-micro-tag', `invest-micro-tag--${extremeTagFor(item.code)}`]"
                >
                  {{
                    extremeTagFor(item.code) === 'max'
                      ? t('invest.dashboard.extremes.max')
                      : t('invest.dashboard.extremes.min')
                  }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <!-- Current Max / Min Summary Strip -->
        <div
          v-if="currentExtremes.max"
          class="invest-extremes-strip"
          data-testid="invest-extremes-strip"
        >
          <div class="invest-extremes-strip__badges">
            <template v-if="!currentExtremes.isSingleOrAllTied">
              <div
                class="invest-extreme-badge invest-extreme-badge--max"
                data-testid="invest-extreme-max"
                @mouseenter="hoverExtremeGroup(currentExtremes.max)"
                @mouseleave="clearExtremeHover"
              >
                <span class="invest-extreme-badge__tag">
                  <q-icon name="north_east" size="13px" />
                  {{ t('invest.dashboard.extremes.currentMax') }}
                </span>
                <span class="invest-extreme-badge__dots">
                  <span
                    v-for="pt in currentExtremes.max.items"
                    :key="pt.series.code"
                    class="invest-extreme-badge__dot"
                    :style="{ backgroundColor: seriesStyle(pt.series).color }"
                  />
                </span>
                <span class="invest-extreme-badge__names">
                  {{ formatExtremeListNames(currentExtremes.max, currentLocale) }}
                </span>
                <strong class="invest-extreme-badge__value">
                  {{ currentExtremes.max.value.toFixed(1) }}%
                </strong>
              </div>

              <div
                v-if="currentExtremes.min"
                class="invest-extreme-badge invest-extreme-badge--min"
                data-testid="invest-extreme-min"
                @mouseenter="hoverExtremeGroup(currentExtremes.min)"
                @mouseleave="clearExtremeHover"
              >
                <span class="invest-extreme-badge__tag">
                  <q-icon name="south_east" size="13px" />
                  {{ t('invest.dashboard.extremes.currentMin') }}
                </span>
                <span class="invest-extreme-badge__dots">
                  <span
                    v-for="pt in currentExtremes.min.items"
                    :key="pt.series.code"
                    class="invest-extreme-badge__dot"
                    :style="{ backgroundColor: seriesStyle(pt.series).color }"
                  />
                </span>
                <span class="invest-extreme-badge__names">
                  {{ formatExtremeListNames(currentExtremes.min, currentLocale) }}
                </span>
                <strong class="invest-extreme-badge__value">
                  {{ currentExtremes.min.value.toFixed(1) }}%
                </strong>
              </div>
            </template>

            <div
              v-else
              class="invest-extreme-badge invest-extreme-badge--single"
              data-testid="invest-extreme-single"
              @mouseenter="hoverExtremeGroup(currentExtremes.max)"
              @mouseleave="clearExtremeHover"
            >
              <span class="invest-extreme-badge__tag">
                <q-icon name="show_chart" size="13px" />
                {{ t('invest.dashboard.extremes.currentSingle') }}
              </span>
              <span class="invest-extreme-badge__dots">
                <span
                  v-for="pt in currentExtremes.max.items"
                  :key="pt.series.code"
                  class="invest-extreme-badge__dot"
                  :style="{ backgroundColor: seriesStyle(pt.series).color }"
                />
              </span>
              <span class="invest-extreme-badge__names">
                {{ formatExtremeListNames(currentExtremes.max, currentLocale) }}
              </span>
              <strong class="invest-extreme-badge__value">
                {{ currentExtremes.max.value.toFixed(1) }}%
              </strong>
            </div>
          </div>

          <div class="invest-extremes-strip__meta">
            {{
              t('invest.dashboard.extremes.showingCount', {
                visible: visibleSeries.length,
                total: seriesList.length,
              })
            }}
          </div>
        </div>

        <q-linear-progress v-if="store.isLoadingSeries" indeterminate color="primary" class="q-mb-sm" />

        <MacroPercentileChart
          :dates="dates"
          :series="seriesList"
          :visible-codes="visibleCodes"
          :hovered-code="uiHoveredCode"
          :hovered-category="hoveredCategory"
          :empty-text="t('invest.dashboard.emptyChart')"
          @hover-code="chartHoveredCode = $event"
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

      <!-- Grouped Snapshot Summary Table -->
      <section v-if="groupedSeries.length > 0" class="invest-panel" data-testid="invest-summary-table">
        <div class="lp-card__header">
          <span class="lp-card__title">{{ t('invest.dashboard.tableTitle') }}</span>
        </div>

        <q-markup-table flat dense class="invest-grouped-table">
          <thead>
            <tr>
              <th class="text-left">{{ t('invest.dashboard.columns.indicator') }}</th>
              <th class="text-center">{{ t('invest.dashboard.columns.frequency') }}</th>
              <th class="text-center">{{ t('invest.dashboard.columns.latestDate') }}</th>
              <th class="text-right">{{ t('invest.dashboard.columns.latestValue') }}</th>
              <th class="text-left">{{ t('invest.dashboard.columns.percentile') }}</th>
              <th class="text-right">{{ t('invest.dashboard.columns.minMax') }}</th>
            </tr>
          </thead>

          <tbody v-for="group in groupedSeries" :key="group.category">
            <tr
              class="invest-table-group-row"
              @mouseenter="hoveredCategory = group.category"
              @mouseleave="hoveredCategory = null"
            >
              <td colspan="6">
                <div class="invest-table-group-row__inner">
                  <div class="invest-table-group-row__left">
                    <q-icon
                      :name="group.meta.icon"
                      size="16px"
                      :style="{ color: $q.dark.isActive ? group.meta.accentDark : group.meta.accentLight }"
                    />
                    <span class="invest-table-group-row__title">{{ categoryLabel(group.category) }}</span>
                    <span class="invest-line-pattern-badge">
                      <svg width="20" height="8" viewBox="0 0 20 8" aria-hidden="true">
                        <line
                          x1="1"
                          y1="4"
                          x2="19"
                          y2="4"
                          :stroke="$q.dark.isActive ? group.meta.accentDark : group.meta.accentLight"
                          stroke-width="2.2"
                          stroke-linecap="round"
                          :stroke-dasharray="group.meta.svgDashArray || undefined"
                        />
                      </svg>
                      <span>{{ patternLabel(group.meta.pattern) }}</span>
                    </span>
                    <span class="invest-category-group__count">
                      {{ visibleCountInGroup(group.category) }}/{{ group.items.length }}
                    </span>
                  </div>
                  <button
                    v-if="groupedSeries.length > 1"
                    type="button"
                    :class="[
                      'invest-group-action-btn',
                      { 'invest-group-action-btn--active': isGroupSolo(group.category) },
                    ]"
                    @click="soloGroup(group.category)"
                  >
                    {{
                      isGroupSolo(group.category)
                        ? t('invest.dashboard.groupActions.exitSolo')
                        : t('invest.dashboard.groupActions.soloGroup')
                    }}
                  </button>
                </div>
              </td>
            </tr>

            <tr
              v-for="row in group.items"
              :key="row.code"
              :class="[
                'invest-table-row',
                {
                  'invest-table-row--muted': !isCodeVisible(row.code),
                  'invest-table-row--focused': isCodeHighlighted(row.code),
                },
              ]"
              @click="toggleCode(row.code)"
              @mouseenter="uiHoveredCode = row.code"
              @mouseleave="uiHoveredCode = null"
            >
              <td class="text-left">
                <div class="invest-table-indicator-cell">
                  <svg width="20" height="8" viewBox="0 0 20 8" aria-hidden="true">
                    <line
                      x1="1"
                      y1="4"
                      x2="19"
                      y2="4"
                      :stroke="seriesStyle(row).color"
                      stroke-width="2.4"
                      stroke-linecap="round"
                      :stroke-dasharray="seriesStyle(row).svgDashArray || undefined"
                    />
                  </svg>
                  <strong>{{ row.name }}</strong>
                  <span class="text-caption text-grey-6">{{ row.code }}</span>
                  <span
                    v-if="extremeTagFor(row.code)"
                    :class="['invest-micro-tag', `invest-micro-tag--${extremeTagFor(row.code)}`]"
                  >
                    {{
                      extremeTagFor(row.code) === 'max'
                        ? t('invest.dashboard.extremes.max')
                        : t('invest.dashboard.extremes.min')
                    }}
                  </span>
                </div>
              </td>

              <td class="text-center">{{ frequencyLabel(row.frequency) }}</td>
              <td class="text-center invest-mono">{{ row.latestDate ?? '-' }}</td>
              <td class="text-right invest-mono">
                {{ formatMacroValue(row.latestValue) }}
                <span v-if="row.unit" class="text-caption text-grey-6">{{ row.unit }}</span>
              </td>
              <td class="text-left">
                <div class="row items-center no-wrap q-gutter-sm">
                  <q-linear-progress
                    :value="(row.latestPercentile ?? 0) / 100"
                    :style="{ width: '84px', color: seriesStyle(row).color }"
                    rounded
                    size="8px"
                  />
                  <span class="invest-mono text-weight-bold">
                    {{ row.latestPercentile !== null ? `${row.latestPercentile.toFixed(1)}%` : '-' }}
                  </span>
                </div>
              </td>
              <td class="text-right invest-mono">
                {{ formatMacroValue(row.minValue) }} ~ {{ formatMacroValue(row.maxValue) }}
              </td>
            </tr>
          </tbody>
        </q-markup-table>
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
import type { IndicatorSeries, InvestRange, PercentileBasis } from '../api/api-invest'
import MacroPercentileChart from '../components/MacroPercentileChart.vue'
import {
  computeCurrentExtremes,
  formatExtremeListNames,
  formatMacroValue,
  getSeriesVisualStyle,
  groupIndicatorsByCategory,
  type ExtremeGroup,
  type LinePattern,
} from '../utils/macro-chart-helpers'

const route = useRoute()
const router = useRouter()
const { t, te, locale } = useI18n()
const $q = useQuasar()
const store = useInvestStore()

const selectedRange = ref<InvestRange>('1Y')
const selectedBasis = ref<PercentileBasis>('WINDOW')
const selectedCategory = ref<string>('ALL')
const visibleCodes = ref<string[]>([])
const hasUserCustomizedVisibility = ref(false)

const uiHoveredCode = ref<string | null>(null)
const chartHoveredCode = ref<string | null>(null)
const hoveredCategory = ref<string | null>(null)

const currentLocale = computed(() => String(locale.value || 'ko'))
const seriesData = computed(() => store.dashboardSeries)
const dates = computed(() => seriesData.value?.dates ?? [])
const seriesList = computed(() => seriesData.value?.series ?? [])
const methodologyNote = computed(() => seriesData.value?.methodology?.note ?? '')

const groupedSeries = computed(() => groupIndicatorsByCategory(seriesList.value))
const visibleSeries = computed(() =>
  seriesList.value.filter((item) => visibleCodes.value.includes(item.code)),
)
const currentExtremes = computed(() => computeCurrentExtremes(visibleSeries.value))

const maxCodeSet = computed(() => {
  if (!currentExtremes.value.max || currentExtremes.value.isSingleOrAllTied) return new Set<string>()
  return new Set(currentExtremes.value.max.items.map((pt) => pt.series.code))
})

const minCodeSet = computed(() => {
  if (!currentExtremes.value.min || currentExtremes.value.isSingleOrAllTied) return new Set<string>()
  return new Set(currentExtremes.value.min.items.map((pt) => pt.series.code))
})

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

function seriesStyle(item: Pick<IndicatorSeries, 'code' | 'category' | 'color'>) {
  return getSeriesVisualStyle(item, $q.dark.isActive)
}

function categoryLabel(cat: string): string {
  const key = `invest.categories.${cat}`
  return te(key) ? t(key) : cat
}

function frequencyLabel(freq: string): string {
  const key = `invest.frequencies.${freq}`
  return te(key) ? t(key) : freq
}

function patternLabel(pattern: LinePattern): string {
  const key = `invest.dashboard.linePatterns.${pattern}`
  return te(key) ? t(key) : pattern
}

function isCodeVisible(code: string): boolean {
  return visibleCodes.value.includes(code)
}

function extremeTagFor(code: string): 'max' | 'min' | null {
  if (!isCodeVisible(code)) return null
  if (maxCodeSet.value.has(code)) return 'max'
  if (minCodeSet.value.has(code)) return 'min'
  return null
}

function isCodeHighlighted(code: string): boolean {
  const activeCode = uiHoveredCode.value ?? chartHoveredCode.value
  if (activeCode) return activeCode === code
  if (hoveredCategory.value) {
    const item = seriesList.value.find((s) => s.code === code)
    return Boolean(item && item.category.toUpperCase() === hoveredCategory.value && isCodeVisible(code))
  }
  return false
}

function isCodeDimmed(code: string): boolean {
  if (!isCodeVisible(code)) return false
  const activeCode = uiHoveredCode.value ?? chartHoveredCode.value
  if (activeCode) return activeCode !== code
  if (hoveredCategory.value) {
    const item = seriesList.value.find((s) => s.code === code)
    return Boolean(item && item.category.toUpperCase() !== hoveredCategory.value)
  }
  return false
}

function codesInGroup(category: string): string[] {
  const target = category.toUpperCase()
  return seriesList.value.filter((s) => s.category.toUpperCase() === target).map((s) => s.code)
}

function visibleCountInGroup(category: string): number {
  const groupCodes = codesInGroup(category)
  return groupCodes.filter((c) => visibleCodes.value.includes(c)).length
}

function isGroupFullyVisible(category: string): boolean {
  const groupCodes = codesInGroup(category)
  return groupCodes.length > 0 && groupCodes.every((c) => visibleCodes.value.includes(c))
}

function isGroupSolo(category: string): boolean {
  const groupCodes = codesInGroup(category)
  if (groupCodes.length === 0 || groupedSeries.value.length <= 1) return false
  return (
    visibleCodes.value.length === groupCodes.length &&
    groupCodes.every((c) => visibleCodes.value.includes(c))
  )
}

function toggleCode(code: string) {
  hasUserCustomizedVisibility.value = true
  if (visibleCodes.value.includes(code)) {
    visibleCodes.value = visibleCodes.value.filter((c) => c !== code)
  } else {
    visibleCodes.value = [...visibleCodes.value, code]
  }
}

function toggleGroup(category: string) {
  hasUserCustomizedVisibility.value = true
  const groupCodes = codesInGroup(category)
  if (isGroupFullyVisible(category)) {
    visibleCodes.value = visibleCodes.value.filter((c) => !groupCodes.includes(c))
  } else {
    const merged = new Set([...visibleCodes.value, ...groupCodes])
    visibleCodes.value = seriesList.value.map((s) => s.code).filter((c) => merged.has(c))
  }
}

function soloGroup(category: string) {
  hasUserCustomizedVisibility.value = true
  if (isGroupSolo(category)) {
    showAll()
    return
  }
  visibleCodes.value = codesInGroup(category)
}

function showAll() {
  hasUserCustomizedVisibility.value = true
  visibleCodes.value = seriesList.value.map((s) => s.code)
}

function hideAll() {
  hasUserCustomizedVisibility.value = true
  visibleCodes.value = []
}

function hoverExtremeGroup(group: ExtremeGroup) {
  if (group.items.length === 1) {
    uiHoveredCode.value = group.items[0].series.code
    hoveredCategory.value = null
  } else if (group.items.length > 1) {
    const categories = new Set(group.items.map((pt) => pt.series.category.toUpperCase()))
    if (categories.size === 1) {
      hoveredCategory.value = group.items[0].series.category.toUpperCase()
      uiHoveredCode.value = null
    } else {
      uiHoveredCode.value = group.anchor.series.code
    }
  }
}

function clearExtremeHover() {
  uiHoveredCode.value = null
  hoveredCategory.value = null
}

function handleCategoryFilterChange() {
  hasUserCustomizedVisibility.value = false
  void loadSeries()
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
  const queryCategory =
    typeof route.query.category === 'string' ? route.query.category.toUpperCase() : ''
  if (['COMMODITY', 'MONEY_SUPPLY', 'EQUITY_INDEX'].includes(queryCategory)) {
    selectedCategory.value = queryCategory
  }
  void loadSeries()
})
</script>
