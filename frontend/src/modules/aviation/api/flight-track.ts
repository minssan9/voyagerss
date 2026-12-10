import service from '@/api/common/axios-voyagerss'

export type FlightTrackSource = 'geo' | 'tracker'

export interface FlightTrackPoint {
  source: FlightTrackSource
  lat: number
  lon: number
  heading?: number
  callsign?: string
  ts: number
}

interface ApiEnvelope<T> {
  result: 'SUCCESS' | 'ERROR'
  message: string
  data: T
}

export async function postFlightTrack(input: {
  source: FlightTrackSource
  lat: number
  lon: number
  heading?: number
  callsign?: string
  ts?: number
}): Promise<FlightTrackPoint> {
  const response = await service.post<ApiEnvelope<FlightTrackPoint>>('/aviation/flight-track', input)
  if (response.data.result === 'ERROR' || !response.data.data) {
    throw new Error(response.data.message || 'Track ingest failed')
  }
  return response.data.data
}

export async function fetchLatestTrack(callsign?: string): Promise<FlightTrackPoint | null> {
  const qs = callsign ? `?callsign=${encodeURIComponent(callsign)}` : ''
  const response = await service.get<ApiEnvelope<FlightTrackPoint>>(`/aviation/flight-track/latest${qs}`, {
    validateStatus: (s) => s === 200 || s === 404,
  })
  if (response.status === 404 || response.data.result === 'ERROR') {
    return null
  }
  return response.data.data
}

export async function fetchTrackTrail(callsign?: string, limit = 200): Promise<FlightTrackPoint[]> {
  const qs = new URLSearchParams()
  if (callsign) qs.set('callsign', callsign)
  qs.set('limit', String(limit))
  const response = await service.get<ApiEnvelope<FlightTrackPoint[]>>(`/aviation/flight-track/trail?${qs}`)
  return response.data.data ?? []
}