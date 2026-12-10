import service from '@/api/common/axios-voyagerss'
import type { ChartGeorefCorner, ChartPlatePayload } from '../utils/chart-georef'

interface ApiEnvelope<T> {
  result: 'SUCCESS' | 'ERROR'
  message: string
  data: T
}

export async function fetchChartPlate(cycle: string, pdf: string): Promise<ChartPlatePayload | null> {
  const response = await service.get<ApiEnvelope<ChartPlatePayload | null>>(
    `/aviation/charts/plates/${cycle}/${pdf}`,
    { validateStatus: (s) => s === 200 || s === 404 },
  )
  if (response.status === 404 || response.data.result === 'ERROR') {
    return null
  }
  return response.data.data
}

export async function analyzeChart(
  cycle: string,
  pdf: string,
  ident?: string,
  code?: string,
): Promise<ChartPlatePayload> {
  const qs = new URLSearchParams()
  if (ident) qs.set('ident', ident)
  if (code) qs.set('code', code)
  const q = qs.toString()
  const response = await service.post<ApiEnvelope<ChartPlatePayload>>(
    `/aviation/charts/analyze/${cycle}/${pdf}${q ? `?${q}` : ''}`,
    undefined,
    { timeout: 300000 },
  )
  if (response.data.result === 'ERROR' || !response.data.data) {
    throw new Error(response.data.message || 'Chart analyze failed')
  }
  return response.data.data
}

export async function putChartGeoref(
  cycle: string,
  pdf: string,
  corners: ChartGeorefCorner[],
  notes?: string,
): Promise<unknown> {
  const response = await service.put<ApiEnvelope<unknown>>(`/aviation/charts/plates/${cycle}/${pdf}/georef`, {
    corners,
    notes,
  })
  if (response.data.result === 'ERROR') {
    throw new Error(response.data.message || 'Georef save failed')
  }
  return response.data.data
}