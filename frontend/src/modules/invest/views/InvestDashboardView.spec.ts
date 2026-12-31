import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { QLinearProgress, QMarkupTable } from 'quasar'
import koInvest from '@/locales/ko/invest.json'
import enInvest from '@/locales/en/invest.json'
import jaInvest from '@/locales/ja/invest.json'
import type { MacroDashboardSeries } from '../api/api-invest'
import { investApi } from '../api/api-invest'
import InvestDashboardView from './InvestDashboardView.vue'

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => ({ query: {} }),
    useRouter: () => ({ push: vi.fn() }),
  }
})

const mockPayload: MacroDashboardSeries = {
  range: '1Y',
  basis: 'WINDOW',
  startDate: '2025-04-01',
  endDate: '2026-04-01',
  dates: ['2026-03-31', '2026-04-01'],
  methodology: {
    alignment: 'FORWARD_FILL',
    percentileFormula: 'EMPIRICAL_MID_RANK',
    basis: 'WINDOW',
    note: 'Forward-fill empirical percentile',
  },
  series: [
    {
      id: 1,
      code: 'GOLD',
      name: '금 (Gold)',
      nameEn: 'Gold Futures',
      category: 'COMMODITY',
      frequency: 'DAILY',
      unit: 'USD/oz',
      color: '#F59E0B',
      latestValue: 2700,
      latestDate: '2026-04-01',
      latestPercentile: 1.6,
      minValue: 2600,
      maxValue: 3200,
      points: [
        { date: '2026-03-31', percentile: 12.0, rawValue: 2750, observedDate: '2026-03-31', isCarriedForward: false },
        { date: '2026-04-01', percentile: 1.6, rawValue: 2700, observedDate: '2026-04-01', isCarriedForward: false },
      ],
    },
    {
      id: 2,
      code: 'COPPER',
      name: '구리 (Copper)',
      nameEn: 'Copper Futures',
      category: 'COMMODITY',
      frequency: 'DAILY',
      unit: 'USD/lb',
      color: '#EA580C',
      latestValue: 4.5,
      latestDate: '2026-04-01',
      latestPercentile: 58.2,
      minValue: 3.9,
      maxValue: 5.1,
      points: [
        { date: '2026-03-31', percentile: 55.0, rawValue: 4.45, observedDate: '2026-03-31', isCarriedForward: false },
        { date: '2026-04-01', percentile: 58.2, rawValue: 4.5, observedDate: '2026-04-01', isCarriedForward: false },
      ],
    },
    {
      id: 3,
      code: 'KR_M2',
      name: '한국 통화량 (KR M2)',
      nameEn: 'Korea M2 Money Supply',
      category: 'MONEY_SUPPLY',
      frequency: 'MONTHLY',
      unit: '십억원',
      color: '#0EA5E9',
      latestValue: 4200,
      latestDate: '2026-03-01',
      latestPercentile: 100.0,
      minValue: 3900,
      maxValue: 4200,
      points: [
        { date: '2026-03-31', percentile: 98.0, rawValue: 4180, observedDate: '2026-02-01', isCarriedForward: true },
        { date: '2026-04-01', percentile: 100.0, rawValue: 4200, observedDate: '2026-03-01', isCarriedForward: true },
      ],
    },
    {
      id: 4,
      code: 'US_M2',
      name: '미국 통화량 (US M2)',
      nameEn: 'US M2 Money Supply',
      category: 'MONEY_SUPPLY',
      frequency: 'MONTHLY',
      unit: 'USD Bn',
      color: '#2563EB',
      latestValue: 21800,
      latestDate: '2026-03-01',
      latestPercentile: 100.0,
      minValue: 20500,
      maxValue: 21800,
      points: [
        { date: '2026-03-31', percentile: 99.0, rawValue: 21700, observedDate: '2026-02-01', isCarriedForward: true },
        { date: '2026-04-01', percentile: 100.0, rawValue: 21800, observedDate: '2026-03-01', isCarriedForward: true },
      ],
    },
    {
      id: 5,
      code: 'KOSPI',
      name: '한국 주가지수 (KOSPI)',
      nameEn: 'KOSPI Composite',
      category: 'EQUITY_INDEX',
      frequency: 'DAILY',
      unit: 'pt',
      color: '#EF4444',
      latestValue: 2650,
      latestDate: '2026-04-01',
      latestPercentile: 74.5,
      minValue: 2300,
      maxValue: 2800,
      points: [
        { date: '2026-03-31', percentile: 71.0, rawValue: 2620, observedDate: '2026-03-31', isCarriedForward: false },
        { date: '2026-04-01', percentile: 74.5, rawValue: 2650, observedDate: '2026-04-01', isCarriedForward: false },
      ],
    },
  ],
}

function mountDashboard(locale: 'ko' | 'en' | 'ja' = 'ko') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const i18n = createI18n({
    legacy: false,
    locale,
    messages: {
      ko: koInvest,
      en: enInvest,
      ja: jaInvest,
    },
  })

  return mount(InvestDashboardView, {
    global: {
      plugins: [pinia, i18n],
      components: { QLinearProgress, QMarkupTable },
      stubs: {
        QPage: { template: '<div><slot /></div>' },
        MacroPercentileChart: {
          template: '<div data-testid="chart-stub" :data-visible="visibleCodes.join(\',\')" />',
          props: ['dates', 'series', 'visibleCodes', 'hoveredCode', 'hoveredCategory', 'emptyText'],
        },
      },
    },
  })
}

describe('InvestDashboardView', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(investApi, 'getDashboardSeries').mockResolvedValue(mockPayload)
  })

  it('groups indicators by category and displays tied MAX and single MIN extreme badges', async () => {
    const wrapper = mountDashboard('ko')
    await flushPromises()

    expect(wrapper.find('[data-testid="invest-group-COMMODITY"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="invest-group-MONEY_SUPPLY"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="invest-group-EQUITY_INDEX"]').exists()).toBe(true)

    const maxBadge = wrapper.find('[data-testid="invest-extreme-max"]')
    const minBadge = wrapper.find('[data-testid="invest-extreme-min"]')
    expect(maxBadge.text()).toContain('한국 통화량, 미국 통화량')
    expect(maxBadge.text()).toContain('100.0%')
    expect(minBadge.text()).toContain('금')
    expect(minBadge.text()).toContain('1.6%')
  })

  it('supports solo group filter and dynamically recalculates current MAX and MIN', async () => {
    const wrapper = mountDashboard('ko')
    await flushPromises()

    // Click Solo on COMMODITY -> only GOLD (1.6%) and COPPER (58.2%) remain visible
    await wrapper.find('[data-testid="invest-group-solo-COMMODITY"]').trigger('click')

    const chartStub = wrapper.find('[data-testid="chart-stub"]')
    expect(chartStub.attributes('data-visible')).toBe('GOLD,COPPER')
    expect(wrapper.find('[data-testid="invest-extreme-max"]').text()).toContain('구리')
    expect(wrapper.find('[data-testid="invest-extreme-max"]').text()).toContain('58.2%')
    expect(wrapper.find('[data-testid="invest-extreme-min"]').text()).toContain('금')
    expect(wrapper.find('[data-testid="invest-extreme-min"]').text()).toContain('1.6%')

    // Clicking Solo again restores all groups
    await wrapper.find('[data-testid="invest-group-solo-COMMODITY"]').trigger('click')
    expect(wrapper.find('[data-testid="invest-extreme-max"]').text()).toContain('100.0%')
  })

  it('toggles an entire category group on and off and updates MAX/MIN badges', async () => {
    const wrapper = mountDashboard('ko')
    await flushPromises()

    // Deselect MONEY_SUPPLY group (KR_M2 & US_M2 at 100%) -> KOSPI (74.5%) becomes MAX
    await wrapper.find('[data-testid="invest-group-toggle-MONEY_SUPPLY"]').trigger('click')
    expect(wrapper.find('[data-testid="invest-extreme-max"]').text()).toContain('한국 주가지수')
    expect(wrapper.find('[data-testid="invest-extreme-max"]').text()).toContain('74.5%')

    // Re-select MONEY_SUPPLY group -> KR_M2 & US_M2 return as tied MAX (100.0%)
    await wrapper.find('[data-testid="invest-group-toggle-MONEY_SUPPLY"]').trigger('click')
    expect(wrapper.find('[data-testid="invest-extreme-max"]').text()).toContain('100.0%')
  })

  it('switches to single-indicator badge when only one indicator is active', async () => {
    const wrapper = mountDashboard('ko')
    await flushPromises()

    // Solo EQUITY_INDEX which has only 1 item (KOSPI)
    await wrapper.find('[data-testid="invest-group-solo-EQUITY_INDEX"]').trigger('click')

    expect(wrapper.find('[data-testid="invest-extreme-single"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="invest-extreme-single"]').text()).toContain('74.5%')
    expect(wrapper.find('[data-testid="invest-extreme-max"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="invest-extreme-min"]').exists()).toBe(false)
  })

  it('renders cleanly in en and ja locales without missing dashboard keys', async () => {
    for (const loc of ['en', 'ja'] as const) {
      const wrapper = mountDashboard(loc)
      await flushPromises()
      expect(wrapper.text()).not.toContain('invest.dashboard.')
    }
  })
})
