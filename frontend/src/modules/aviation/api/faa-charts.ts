import service from '@/api/common/axios-voyagerss'

export interface FaaCycle {
  cycle: string
  effective: string
  nextEffective: string
  supplementCycle: string
  vfrEdition: string
}

export interface FaaChart {
  code: string
  name: string
  pdf: string
  action: string
}

export interface FaaAirportCharts extends FaaCycle {
  ident: string
  charts: FaaChart[]
}

interface ApiEnvelope<T> {
  result: 'SUCCESS' | 'ERROR'
  message: string
  data: T
}

export async function fetchFaaCycle(): Promise<FaaCycle> {
  const response = await service.get<ApiEnvelope<FaaCycle>>('/aviation/charts/cycle')
  return response.data.data
}

export async function fetchAirportCharts(ident: string): Promise<FaaAirportCharts> {
  // First request of a cycle downloads the ~16 MB FAA metafile server-side.
  const response = await service.get<ApiEnvelope<FaaAirportCharts>>(`/aviation/charts/airports/${ident}`, { timeout: 90000 })
  return response.data.data
}

export function chartPdfUrl(cycle: string, pdf: string, download = false): string {
  return `${import.meta.env.VITE_API_BASE_URL}/aviation/charts/pdf/${cycle}/${pdf}${download ? '?download=1' : ''}`
}

export function chartRasterUrl(cycle: string, pdf: string): string {
  return `${import.meta.env.VITE_API_BASE_URL}/aviation/charts/raster/${cycle}/${pdf}`
}
