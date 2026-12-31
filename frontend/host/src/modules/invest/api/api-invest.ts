import service from '@/api/common/axios-voyagerss'

export type InvestCategory = 'COMMODITY' | 'MONEY_SUPPLY' | 'EQUITY_INDEX' | 'CUSTOM'
export type InvestSourceType = 'YAHOO' | 'FRED_CSV' | 'FRED_API' | 'ECOS' | 'MANUAL'
export type InvestFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY'
export type InvestRange = '3M' | '6M' | '1Y' | '3Y' | '5Y' | 'ALL'
export type PercentileBasis = 'WINDOW' | 'ALL'

export interface InvestOverviewIndicator {
  id: number
  code: string
  name: string
  nameEn: string | null
  category: InvestCategory | string
  sourceType: InvestSourceType | string
  sourceSymbol: string
  frequency: InvestFrequency | string
  unit: string
  color: string
  description: string | null
  sortOrder: number
  isActive: boolean
  lastSyncedAt: string | null
  lastSyncStatus: string | null
  lastSyncCount: number
  lastSyncError: string | null
  observationCount: number
  latestDate: string | null
  latestValue: number | null
  previousDate: string | null
  previousValue: number | null
  changeValue: number | null
  changePct: number | null
  percentile1Y: number | null
  percentileAll: number | null
}

export interface InvestOverviewResponse {
  totalIndicators: number
  activeIndicators: number
  lastSyncedAt: string | null
  indicators: InvestOverviewIndicator[]
}

export interface DailySeriesPoint {
  date: string
  percentile: number | null
  rawValue: number | null
  observedDate: string | null
  isCarriedForward: boolean
}

export interface IndicatorSeries {
  id: number
  code: string
  name: string
  nameEn: string | null
  category: string
  frequency: string
  unit: string
  color: string
  latestValue: number | null
  latestDate: string | null
  latestPercentile: number | null
  minValue: number | null
  maxValue: number | null
  points: DailySeriesPoint[]
}

export interface MacroDashboardSeries {
  range: string
  basis: PercentileBasis
  startDate: string | null
  endDate: string | null
  dates: string[]
  methodology: {
    alignment: 'FORWARD_FILL'
    percentileFormula: 'EMPIRICAL_MID_RANK'
    basis: PercentileBasis
    note: string
  }
  series: IndicatorSeries[]
}

export interface InvestIndicatorRecord {
  id: number
  code: string
  name: string
  nameEn: string | null
  category: InvestCategory | string
  sourceType: InvestSourceType | string
  sourceSymbol: string
  frequency: InvestFrequency | string
  unit: string
  color: string
  description: string | null
  sortOrder: number
  isActive: boolean
  lastSyncedAt: string | null
  lastSyncStatus: string | null
  lastSyncCount: number
  lastSyncError: string | null
  observationCount: number
  earliestDate: string | null
  latestDate: string | null
  createdAt: string
  updatedAt: string
}

export interface InvestIndicatorForm {
  code: string
  name: string
  nameEn?: string | null
  category: InvestCategory | string
  sourceType: InvestSourceType | string
  sourceSymbol: string
  frequency: InvestFrequency | string
  unit: string
  color: string
  description?: string | null
  sortOrder: number
  isActive: boolean
}

export interface IndicatorValueRecord {
  id: string
  indicatorId: number
  obsDate: string
  value: number
  sourceRawDate: string | null
  isManual: boolean
  note: string | null
  updatedAt: string
}

export interface InvestSyncLogRecord {
  id: string
  indicatorId: number | null
  indicatorCode: string | null
  indicatorName: string | null
  triggerType: string
  status: string
  startDate: string | null
  endDate: string | null
  fetchedCount: number
  upsertedCount: number
  message: string | null
  errorDetail: string | null
  startedAt: string
  finishedAt: string | null
}

export interface SyncIndicatorResult {
  indicatorId: number
  code: string
  name: string
  status: 'SUCCESS' | 'SKIPPED' | 'FAILED'
  fetchedCount: number
  upsertedCount: number
  message: string
  error?: string
}

export interface SyncAllResult {
  total: number
  succeeded: number
  failed: number
  skipped: number
  results: SyncIndicatorResult[]
}

export const investApi = {
  async getOverview(): Promise<InvestOverviewResponse> {
    const res = await service.get('/invest/overview')
    return res.data.data
  },

  async getDashboardSeries(params: {
    range?: InvestRange
    codes?: string[]
    category?: string
    basis?: PercentileBasis
    from?: string
    to?: string
  }): Promise<MacroDashboardSeries> {
    const query: Record<string, string> = {}
    if (params.range) query.range = params.range
    if (params.codes?.length) query.codes = params.codes.join(',')
    if (params.category && params.category !== 'ALL') query.category = params.category
    if (params.basis) query.basis = params.basis
    if (params.from) query.from = params.from
    if (params.to) query.to = params.to
    const res = await service.get('/invest/dashboard/series', { params: query })
    return res.data.data
  },

  async listIndicators(activeOnly = false): Promise<InvestIndicatorRecord[]> {
    const res = await service.get('/invest/indicators', {
      params: activeOnly ? { activeOnly: 'true' } : undefined,
    })
    return res.data.data
  },

  async createIndicator(payload: InvestIndicatorForm): Promise<InvestIndicatorRecord> {
    const res = await service.post('/invest/indicators', payload)
    return res.data.data
  },

  async updateIndicator(
    id: number,
    payload: Partial<Omit<InvestIndicatorForm, 'code'>>,
  ): Promise<InvestIndicatorRecord> {
    const res = await service.put(`/invest/indicators/${id}`, payload)
    return res.data.data
  },

  async deleteIndicator(id: number): Promise<void> {
    await service.delete(`/invest/indicators/${id}`)
  },

  async listValues(
    indicatorId: number,
    params?: { from?: string; to?: string; limit?: number },
  ): Promise<IndicatorValueRecord[]> {
    const res = await service.get(`/invest/indicators/${indicatorId}/values`, { params })
    return res.data.data
  },

  async upsertValue(
    indicatorId: number,
    payload: { obsDate: string; value: number; note?: string | null },
  ): Promise<IndicatorValueRecord> {
    const res = await service.post(`/invest/indicators/${indicatorId}/values`, payload)
    return res.data.data
  },

  async deleteValue(indicatorId: number, valueId: string): Promise<void> {
    await service.delete(`/invest/indicators/${indicatorId}/values/${valueId}`)
  },

  async syncAll(payload?: { fromDate?: string; toDate?: string }): Promise<SyncAllResult> {
    const res = await service.post('/invest/sync', payload ?? {}, { timeout: 120000 })
    return res.data.data
  },

  async syncOne(
    indicatorId: number,
    payload?: { fromDate?: string; toDate?: string },
  ): Promise<SyncIndicatorResult> {
    const res = await service.post(`/invest/indicators/${indicatorId}/sync`, payload ?? {}, {
      timeout: 90000,
    })
    return res.data.data
  },

  async listSyncLogs(params?: { indicatorId?: number; limit?: number }): Promise<InvestSyncLogRecord[]> {
    const res = await service.get('/invest/sync/logs', { params })
    return res.data.data
  },
}
