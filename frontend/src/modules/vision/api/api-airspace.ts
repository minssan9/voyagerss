import service from '@/api/common/axios-voyagerss'
import axios from 'axios'
import { i18n } from '@/locales/i18n'
import { isDenied, openStream } from '@/modules/vision/api/api-vision'

// Mirrors backend/src/modules/airspace/airspace.types.ts
export type ThreatLevel = 'LOW' | 'MEDIUM' | 'HIGH'
export type GimbalMode = 'auto' | 'lock' | 'manual' | 'home'
export type TrailPoint = [number, number, number | null]

export interface AirspaceTrack {
  id: number
  status: 'confirmed' | 'tentative'
  label: string
  azimuth: number
  elevation: number
  range: number | null
  radialVelocity: number | null
  sources: string[]
  threat: ThreatLevel
  threatScore: number
  age?: number
  trail?: TrailPoint[]
}

export interface AirspaceGimbal {
  pan: number
  tilt: number
  targetId: number | null
  mode?: GimbalMode
  lockId?: number | null
  commandSeq?: number
}

export interface AirspaceSnapshot {
  sessionId?: string
  ts: number
  fps?: number
  gimbal: AirspaceGimbal
  sensors?: { camera: string; radar: string }
  camera?: { hfov: number; vfov: number }
  tracks: AirspaceTrack[]
}

export interface AirspaceEvent {
  seq: number
  at: string
  sessionId?: string
  type: 'track_new' | 'threat_up' | 'track_lost'
  trackId: number
  threat?: ThreatLevel
  label?: string
  azimuth?: number
  elevation?: number
  range?: number | null
}

export interface GimbalCommand {
  seq: number
  mode: GimbalMode
  trackId?: number
  pan?: number
  tilt?: number
}

export type GimbalCommandInput =
  | { mode: 'auto' | 'home' }
  | { mode: 'lock'; trackId: number }
  | { mode: 'manual'; pan: number; tilt: number }

export interface AirspaceStatus {
  online: boolean
  receivedAt: string | null
  snapshot: AirspaceSnapshot | null
  pendingCommand: GimbalCommand | null
  cameraLive: boolean
  history: boolean
}

export interface TrackSummary {
  sessionId: string
  trackId: number
  label: string
  maxThreat: ThreatLevel
  maxScore: number
  minRangeM: number | null
  sources: string
  lastAzimuth: number
  lastElevation: number
  firstSeen: string
  lastSeen: string
}

export interface HistoryQuery {
  from?: string
  to?: string
  threat?: ThreatLevel
  limit: number
  offset: number
}

export interface HistoryPage<T> {
  rows: T[]
  total: number
}

interface ApiEnvelope<T> {
  result: 'SUCCESS' | 'ERROR'
  message: string
  data: T | null
  /** 401/403 응답. 반복 호출하는 화면은 멈춰야 한다 */
  denied?: boolean
}

function readError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined
    if (data && typeof data.message === 'string') return data.message
    return error.message
  }
  return i18n.global.t('airspace.errors.requestFailed')
}

async function unwrap<T>(request: Promise<{ data: ApiEnvelope<T> }>): Promise<ApiEnvelope<T>> {
  try {
    return (await request).data
  } catch (error) {
    return { result: 'ERROR', message: readError(error), data: null, denied: isDenied(error) }
  }
}

export function openAirspaceCamera(signal: AbortSignal) {
  return openStream('/airspace/camera/stream', 'multipart/', signal)
}

export function getAirspaceStatus(): Promise<ApiEnvelope<AirspaceStatus>> {
  return unwrap(service.get('/airspace/status'))
}

export function getAirspaceEvents(limit = 100): Promise<ApiEnvelope<AirspaceEvent[]>> {
  return unwrap(service.get('/airspace/events', { params: { limit } }))
}

export function sendGimbalCommand(command: GimbalCommandInput): Promise<ApiEnvelope<GimbalCommand>> {
  return unwrap(service.post('/airspace/gimbal', command))
}

export function getHistoryEvents(q: HistoryQuery): Promise<ApiEnvelope<HistoryPage<AirspaceEvent>>> {
  return unwrap(service.get('/airspace/history/events', { params: q }))
}

export function getHistoryTracks(q: HistoryQuery): Promise<ApiEnvelope<HistoryPage<TrackSummary>>> {
  return unwrap(service.get('/airspace/history/tracks', { params: q }))
}

const RECONNECT_MS = 3000

async function readServerEvents(
  stream: ReadableStream<Uint8Array>,
  onMessage: (kind: string, data: string) => void,
): Promise<void> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      const blocks = (buffer + decoder.decode(value, { stream: true })).split('\n\n')
      buffer = blocks.pop() ?? ''
      for (const block of blocks) {
        const message = /^event: (.*)\ndata: (.*)$/.exec(block)
        if (!message) continue
        try {
          onMessage(message[1], message[2])
        } catch (error) {
          // 메시지 하나를 처리하지 못해도 EventSource 처럼 연결은 유지한다.
          console.error('airspace stream message failed', error)
        }
      }
    }
  } finally {
    reader.cancel().catch(() => undefined)
  }
}

/** 끊기면 다시 연결한다. 401/403 이거나 반환된 함수로 닫으면 멈춘다 */
export function openAirspaceStream(handlers: {
  onSnapshot: (snapshot: AirspaceSnapshot) => void
  onEvent: (event: AirspaceEvent) => void
  onCommand?: (command: GimbalCommand) => void
  onConnection: (connected: boolean) => void
}): () => void {
  const ctrl = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined

  async function connect() {
    const { stream, denied } = await openStream('/airspace/stream', 'text/event-stream', ctrl.signal)
    if (stream && !ctrl.signal.aborted) {
      handlers.onConnection(true)
      await readServerEvents(stream, (kind, data) => {
        if (kind === 'snapshot') handlers.onSnapshot(JSON.parse(data))
        else if (kind === 'event') handlers.onEvent(JSON.parse(data))
        else if (kind === 'command') handlers.onCommand?.(JSON.parse(data))
      }).catch(() => undefined)
    }
    if (ctrl.signal.aborted) return
    handlers.onConnection(false)
    if (!denied) timer = setTimeout(connect, RECONNECT_MS)
  }

  void connect()
  return () => {
    ctrl.abort()
    clearTimeout(timer)
  }
}

/** RFC 4180 CSV; values containing commas, quotes or newlines are quoted. */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
