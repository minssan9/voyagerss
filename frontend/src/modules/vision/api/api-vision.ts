import service from '@/api/common/axios-voyagerss'
import axios from 'axios'
import { i18n } from '@/locales/i18n'

export interface ApiEnvelope<T> {
  result: 'SUCCESS' | 'ERROR'
  message: string
  data: T | null
  /** 401/403 응답. 반복 호출하는 화면은 멈춰야 한다 */
  denied?: boolean
}

export interface VisionEndpoints {
  camBaseUrl: string
  judgeBaseUrl: string
}

export interface JudgeRecord {
  id: number
  created_at: string
  endpoint: string
  question: string
  choices: string[] | null
  result: Record<string, number>
  image_filename: string
  device: string
  model_name: string
}

function readError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (data && typeof data === 'object' && 'message' in data && typeof (data as { message: unknown }).message === 'string') {
      return (data as { message: string }).message
    }
    return error.message
  }
  return i18n.global.t('vision.errors.requestFailed')
}

export function isDenied(error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  return status === 401 || status === 403
}

async function unwrap<T>(request: Promise<{ data: ApiEnvelope<T> }>): Promise<ApiEnvelope<T>> {
  try {
    const response = await request
    return response.data
  } catch (error) {
    return { result: 'ERROR', message: readError(error), data: null, denied: isDenied(error) }
  }
}

export function visionAssetUrl(path: string): string {
  const base = String(import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
  return `${base}${path}`
}

export function getVisionConfig(): Promise<ApiEnvelope<VisionEndpoints>> {
  return unwrap(service.get('/vision/config'))
}

export function saveVisionConfig(body: VisionEndpoints): Promise<ApiEnvelope<VisionEndpoints>> {
  return unwrap(service.put('/vision/config', body))
}

export function getCamStatus(): Promise<ApiEnvelope<Record<string, unknown>>> {
  return unwrap(service.get('/vision/cam/status'))
}

export function getJudgeHealth(): Promise<ApiEnvelope<{ device: string; model_name: string }>> {
  return unwrap(service.get('/vision/judge/health'))
}

export function listJudgeRecords(): Promise<ApiEnvelope<JudgeRecord[]>> {
  return unwrap(service.get('/vision/judge/records'))
}

/** <img src> 는 토큰을 못 보내므로 Blob 으로 받는다. 서버 오류는 200 + JSON 으로 온다 */
export async function getJudgeImage(filename: string): Promise<Blob | null> {
  try {
    const { data } = await service.get<Blob>(`/vision/judge/images/${encodeURIComponent(filename)}`, { responseType: 'blob' })
    return data.type.startsWith('application/json') ? null : data
  } catch {
    return null
  }
}

/** <img>·EventSource 는 토큰을 못 보내므로 스트림을 직접 연다. denied 는 401/403 이라 다시 열면 안 된다는 뜻 */
export async function openStream(
  path: string,
  contentType: string,
  signal: AbortSignal,
): Promise<{ stream: ReadableStream<Uint8Array> | null; denied: boolean }> {
  try {
    const { data, headers } = await service.get<ReadableStream<Uint8Array>>(path, {
      adapter: 'fetch',
      responseType: 'stream',
      timeout: 0,
      signal,
    })
    if (String(headers['content-type']).startsWith(contentType)) return { stream: data, denied: false }
    await data.cancel()
    return { stream: null, denied: false }
  } catch (error) {
    return { stream: null, denied: isDenied(error) }
  }
}

/** vision_cam MJPEG 스트림. 연결할 수 없으면 null */
export async function openCamStream(signal: AbortSignal): Promise<ReadableStream<Uint8Array> | null> {
  return (await openStream('/vision/cam/stream', 'multipart/', signal)).stream
}

export interface JudgeOptions {
  /** false면 vision_judge 이력에 저장하지 않음 (라이브 분석용) */
  save?: boolean
  signal?: AbortSignal
}

export type JudgeMode = 'bool' | 'choice'

function judgeForm(image: Blob, question: string, choices?: string, save?: boolean): FormData {
  const form = new FormData()
  form.append('image', image, image instanceof File ? image.name : 'frame.jpg')
  form.append('question', question)
  if (choices !== undefined) {
    form.append('choices', choices)
  }
  if (save !== undefined) {
    form.append('save', String(save))
  }
  return form
}

function multipartConfig(signal?: AbortSignal) {
  return { ...multipart, signal }
}

const multipart = {
  timeout: 180000,
  transformRequest: [(data: FormData, headers: Record<string, unknown>) => {
    if (headers) {
      delete headers['Content-Type']
    }
    return data
  }],
}

export function postCamFrame(image: File): Promise<ApiEnvelope<Record<string, unknown>>> {
  const form = new FormData()
  form.append('image', image)
  return unwrap(service.post('/vision/cam/frame', form, { ...multipart, timeout: 15000 }))
}

export function postJudgeBool(
  image: Blob,
  question: string,
  options: JudgeOptions = {},
): Promise<ApiEnvelope<{ probability: number }>> {
  return unwrap(service.post(
    '/vision/judge/bool',
    judgeForm(image, question, undefined, options.save),
    multipartConfig(options.signal),
  ))
}

export function postJudgeChoice(
  image: Blob,
  question: string,
  choices: string,
  options: JudgeOptions = {},
): Promise<ApiEnvelope<{ probabilities: Record<string, number> }>> {
  return unwrap(service.post(
    '/vision/judge/choice',
    judgeForm(image, question, choices, options.save),
    multipartConfig(options.signal),
  ))
}

/** 서버(BE)가 vision_cam 최신 프레임을 직접 가져와 판정 */
export function postJudgeCam(
  body: { mode: JudgeMode; question: string; choices?: string; save?: boolean },
  signal?: AbortSignal,
): Promise<ApiEnvelope<{ probability?: number; probabilities?: Record<string, number> }>> {
  return unwrap(service.post('/vision/judge/cam', body, { timeout: 180000, signal }))
}

export interface Scan {
  id: string
  state: 'queued' | 'processing' | 'done' | 'failed'
  photos: number
  createdAt: string
  updatedAt?: string
  progress?: number
  error?: string
}

export function listScans(): Promise<ApiEnvelope<Scan[]>> {
  return unwrap(service.get('/vision/scans'))
}

export function createScan(photos: File[], onProgress?: (fraction: number) => void): Promise<ApiEnvelope<Scan>> {
  const form = new FormData()
  photos.forEach((photo) => form.append('photos', photo))
  // shortcut: one request for the whole set; switch to batched uploads if large sets time out on mobile networks.
  return unwrap(service.post('/vision/scans', form, {
    timeout: 0,
    onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
  }))
}

export function scanFileUrl(id: string, name: 'model.usdz' | 'model.zip'): string {
  return visionAssetUrl(`/vision/scans/${id}/files/${name}`)
}
