import service from '@/api/common/axios-voyagerss'

export interface AssetSummary {
  accountSeq: number
  usdKrw: number | null
  purchaseKrw: number
  marketValueKrw: number
  profitKrw: number
  dailyProfitKrw: number
  cashKrw: number
  cashUsd: number
}

export interface AssetHolding {
  accountSeq: number
  symbol: string
  name: string
  marketCountry: string
  currency: string
  quantity: number
  avgPrice: number
  lastPrice: number
  marketValue: number
  profitAmount: number
  profitRate: number
  dailyProfitRate: number
  marketValueKrw: number
}

export interface AssetOverview {
  date: string | null
  summaries: AssetSummary[]
  holdings: AssetHolding[]
}

export interface AssetHistoryPoint {
  date: string
  marketValueKrw: number
  purchaseKrw: number
  profitKrw: number
  cashKrw: number
}

export type ChannelResult = { status: 'sent' | 'skipped' | 'failed'; error?: string }

export const assetApi = {
  overview: async () => (await service.get<AssetOverview>('/asset/overview')).data,
  history: async (days: number) => (await service.get<AssetHistoryPoint[]>('/asset/history', { params: { days } })).data,
  testNotify: async () => (await service.post<Record<'telegram' | 'slack', ChannelResult>>('/asset/notify/test')).data,
  sync: async () => (await service.post<{ date: string; accounts: number; holdings: number }>('/asset/sync')).data,
}

/** 토스 원본 보유종목(금액은 문자열, 거래통화 기준) */
export interface TossHoldingItem {
  symbol: string
  name: string
  currency: 'KRW' | 'USD'
  quantity: string
  lastPrice: string
  marketValue: { amount: string }
  profitLoss: { rate: string }
  dailyProfitLoss: { rate: string }
}

export type TossAccountSnapshot = AssetSummary & { items: TossHoldingItem[] }

export const tossApi = {
  token: async (clientId: string, clientSecret: string) =>
    (await service.post<{ accessToken: string; expiresIn: number }>('/asset/toss/token', { clientId, clientSecret })).data,
  summary: async (token: string) =>
    (await service.get<TossAccountSnapshot[]>('/asset/toss/summary', { headers: { 'X-Toss-Token': token } })).data,
}
