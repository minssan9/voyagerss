<template>
  <q-page class="lp-page" data-testid="invest-landing">
    <div class="lp-container">
      <!-- Hero -->
      <section class="lp-hero">
        <span class="lp-badge lp-tone--blue">
          <q-icon name="show_chart" size="14px" />
          {{ t('invest.badge') }}
        </span>
        <h1 class="lp-title text-pre-line">{{ t('invest.landing.title') }}</h1>
        <p class="lp-subtitle text-pre-line">{{ t('invest.landing.subtitle') }}</p>
        <div class="lp-actions">
          <q-btn
            class="lp-btn-primary"
            icon="stacked_line_chart"
            :label="t('invest.landing.ctaDashboard')"
            no-caps
            unelevated
            @click="router.push('/invest/dashboard')"
          />
          <q-btn
            class="lp-btn-secondary"
            icon="tune"
            :label="t('invest.landing.ctaIndicators')"
            no-caps
            outline
            @click="router.push('/invest/indicators')"
          />
        </div>
      </section>

      <!-- Stats Strip -->
      <div class="lp-stats">
        <div class="lp-stat">
          <div class="lp-stat__icon lp-tone--blue"><q-icon name="analytics" size="22px" /></div>
          <div class="lp-stat__value">{{ overview?.activeIndicators ?? 0 }}</div>
          <div class="lp-stat__label">{{ t('invest.landing.stats.activeIndicators') }}</div>
        </div>
        <div class="lp-stat">
          <div class="lp-stat__icon lp-tone--teal"><q-icon name="category" size="22px" /></div>
          <div class="lp-stat__value">{{ categoryCount }}</div>
          <div class="lp-stat__label">{{ t('invest.landing.stats.categories') }}</div>
        </div>
        <div class="lp-stat">
          <div class="lp-stat__icon lp-tone--amber"><q-icon name="sync" size="22px" /></div>
          <div class="lp-stat__value">{{ formattedLastSynced }}</div>
          <div class="lp-stat__label">{{ t('invest.landing.stats.lastSynced') }}</div>
        </div>
      </div>

      <!-- Summary Indicator Cards Grouped by Category -->
      <section class="q-mt-lg">
        <div class="invest-page__header q-mb-md">
          <div>
            <h2 class="invest-page__title">{{ t('invest.landing.summaryTitle') }}</h2>
            <p class="invest-page__subtitle">{{ t('invest.landing.summarySubtitle') }}</p>
          </div>
          <q-btn
            flat
            dense
            no-caps
            icon="refresh"
            :label="t('common.refresh')"
            :loading="store.isLoadingOverview"
            @click="loadOverview"
          />
        </div>

        <q-banner v-if="loadError" rounded class="bg-red-1 text-red-10 q-mb-md">
          {{ loadError }}
        </q-banner>

        <div v-if="store.isLoadingOverview && !overview" class="invest-kpi-grid">
          <q-card v-for="n in 8" :key="n" flat bordered class="invest-kpi-card">
            <q-skeleton type="text" width="60%" />
            <q-skeleton type="text" width="45%" height="28px" />
            <q-skeleton type="rect" height="8px" />
          </q-card>
        </div>

        <div v-else-if="groupedIndicators.length > 0" class="invest-landing-groups">
          <div
            v-for="group in groupedIndicators"
            :key="group.category"
            class="invest-landing-group"
            :data-testid="`invest-landing-group-${group.category}`"
          >
            <div class="invest-landing-group__header">
              <div class="invest-landing-group__title-wrap">
                <q-icon
                  :name="group.meta.icon"
                  size="18px"
                  :style="{ color: $q.dark.isActive ? group.meta.accentDark : group.meta.accentLight }"
                />
                <h3 class="invest-landing-group__title">{{ categoryLabel(group.category) }}</h3>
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
                  {{ t('invest.landing.groupCount', { count: group.items.length }) }}
                </span>
              </div>

              <q-btn
                flat
                dense
                no-caps
                size="sm"
                color="primary"
                icon-right="arrow_forward"
                :label="t('invest.landing.openGroupDashboard')"
                @click="openDashboardForCategory(group.category)"
              />
            </div>

            <div class="invest-kpi-grid invest-kpi-grid--grouped">
              <article
                v-for="item in group.items"
                :key="item.code"
                class="invest-kpi-card cursor-pointer"
                @click="openDashboardFor(item.code)"
              >
                <div class="invest-kpi-card__top">
                  <div class="invest-kpi-card__title-wrap">
                    <span
                      class="invest-kpi-card__dot"
                      :style="{ backgroundColor: itemVisualStyle(item).color }"
                    />
                    <span class="invest-kpi-card__name">{{ item.name }}</span>
                  </div>
                  <span class="invest-kpi-card__code">{{ item.code }}</span>
                </div>

                <div class="invest-kpi-card__value-row">
                  <div>
                    <span class="invest-kpi-card__value">{{ formatMacroValue(item.latestValue) }}</span>
                    <span v-if="item.latestValue !== null && item.unit" class="invest-kpi-card__unit">
                      {{ item.unit }}
                    </span>
                  </div>
                  <span :class="['invest-kpi-card__delta', deltaClass(item.changePct)]">
                    {{ formatDelta(item.changePct) }}
                  </span>
                </div>

                <div class="invest-kpi-card__percentile">
                  <div class="invest-kpi-card__percentile-row">
                    <span>{{ t('invest.landing.percentile1Y') }}</span>
                    <strong>{{ item.percentile1Y !== null ? `${item.percentile1Y.toFixed(1)}%` : '-' }}</strong>
                  </div>
                  <div class="invest-kpi-card__bar-track">
                    <div
                      class="invest-kpi-card__bar-fill"
                      :style="{
                        width: `${item.percentile1Y ?? 0}%`,
                        backgroundColor: itemVisualStyle(item).color,
                      }"
                    />
                  </div>
                </div>

                <div class="invest-kpi-card__footer">
                  <span>{{ frequencyLabel(item.frequency) }}</span>
                  <span>{{ item.latestDate ?? t('invest.landing.noValue') }}</span>
                </div>
              </article>
            </div>
          </div>
        </div>

        <q-banner v-else rounded class="bg-blue-1 text-blue-10">
          {{ t('invest.landing.emptyData') }}
        </q-banner>
      </section>

      <!-- Quick Navigation -->
      <div class="lp-nav-grid q-mt-lg">
        <div class="lp-nav-card" @click="router.push('/invest/dashboard')">
          <div class="lp-nav-card__icon lp-tone--blue">
            <q-icon name="stacked_line_chart" size="24px" />
          </div>
          <div class="lp-nav-card__title">{{ t('invest.landing.nav.dashboardTitle') }}</div>
          <div class="lp-nav-card__desc">{{ t('invest.landing.nav.dashboardDesc') }}</div>
          <q-icon name="arrow_forward_ios" size="14px" class="lp-nav-card__arrow" />
        </div>

        <div class="lp-nav-card" @click="router.push('/invest/indicators')">
          <div class="lp-nav-card__icon lp-tone--teal">
            <q-icon name="tune" size="24px" />
          </div>
          <div class="lp-nav-card__title">{{ t('invest.landing.nav.indicatorsTitle') }}</div>
          <div class="lp-nav-card__desc">{{ t('invest.landing.nav.indicatorsDesc') }}</div>
          <q-icon name="arrow_forward_ios" size="14px" class="lp-nav-card__arrow" />
        </div>

        <div class="lp-nav-card" @click="router.push('/admin/integrations')">
          <div class="lp-nav-card__icon lp-tone--amber">
            <q-icon name="hub" size="24px" />
          </div>
          <div class="lp-nav-card__title">{{ t('invest.landing.nav.integrationsTitle') }}</div>
          <div class="lp-nav-card__desc">{{ t('invest.landing.nav.integrationsDesc') }}</div>
          <q-icon name="arrow_forward_ios" size="14px" class="lp-nav-card__arrow" />
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useInvestStore } from '../store/store-invest'
import type { InvestOverviewIndicator } from '../api/api-invest'
import {
  formatMacroValue,
  getSeriesVisualStyle,
  groupIndicatorsByCategory,
  type LinePattern,
} from '../utils/macro-chart-helpers'

const router = useRouter()
const { t, te } = useI18n()
const $q = useQuasar()
const store = useInvestStore()
const loadError = ref('')

const overview = computed(() => store.overview)
const indicators = computed(() => overview.value?.indicators ?? [])
const groupedIndicators = computed(() => groupIndicatorsByCategory(indicators.value))

const categoryCount = computed(() => groupedIndicators.value.length)

const formattedLastSynced = computed(() => {
  const iso = overview.value?.lastSyncedAt
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleDateString(undefined, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
})

function itemVisualStyle(item: Pick<InvestOverviewIndicator, 'code' | 'category' | 'color'>) {
  return getSeriesVisualStyle(item, $q.dark.isActive)
}

function formatDelta(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '-'
  const sign = pct > 0 ? '+' : ''
  return `${sign}${pct.toFixed(2)}%`
}

function deltaClass(pct: number | null): string {
  if (pct === null || pct === 0) return 'invest-kpi-card__delta--flat'
  return pct > 0 ? 'invest-kpi-card__delta--up' : 'invest-kpi-card__delta--down'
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

function openDashboardFor(code: string) {
  router.push({ path: '/invest/dashboard', query: { code } })
}

function openDashboardForCategory(category: string) {
  router.push({ path: '/invest/dashboard', query: { category } })
}

async function loadOverview() {
  loadError.value = ''
  try {
    await store.fetchOverview()
  } catch (err: any) {
    loadError.value = err?.message || t('invest.indicators.notify.loadFailed')
  }
}

onMounted(() => {
  void loadOverview()
})
</script>
