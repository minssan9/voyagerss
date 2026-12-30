import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  investApi,
  type InvestIndicatorRecord,
  type InvestOverviewResponse,
  type InvestRange,
  type InvestSyncLogRecord,
  type MacroDashboardSeries,
  type PercentileBasis,
} from '../api/api-invest'

export const useInvestStore = defineStore('invest', () => {
  const overview = ref<InvestOverviewResponse | null>(null)
  const dashboardSeries = ref<MacroDashboardSeries | null>(null)
  const indicators = ref<InvestIndicatorRecord[]>([])
  const syncLogs = ref<InvestSyncLogRecord[]>([])
  const isLoadingOverview = ref(false)
  const isLoadingSeries = ref(false)
  const isLoadingIndicators = ref(false)
  const isSyncing = ref(false)

  async function fetchOverview() {
    isLoadingOverview.value = true
    try {
      overview.value = await investApi.getOverview()
    } finally {
      isLoadingOverview.value = false
    }
  }

  async function fetchDashboardSeries(params: {
    range?: InvestRange
    codes?: string[]
    category?: string
    basis?: PercentileBasis
  }) {
    isLoadingSeries.value = true
    try {
      dashboardSeries.value = await investApi.getDashboardSeries(params)
    } finally {
      isLoadingSeries.value = false
    }
  }

  async function fetchIndicators() {
    isLoadingIndicators.value = true
    try {
      indicators.value = await investApi.listIndicators(false)
    } finally {
      isLoadingIndicators.value = false
    }
  }

  async function fetchSyncLogs(indicatorId?: number, limit = 50) {
    syncLogs.value = await investApi.listSyncLogs({ indicatorId, limit })
  }

  return {
    overview,
    dashboardSeries,
    indicators,
    syncLogs,
    isLoadingOverview,
    isLoadingSeries,
    isLoadingIndicators,
    isSyncing,
    fetchOverview,
    fetchDashboardSeries,
    fetchIndicators,
    fetchSyncLogs,
  }
})
