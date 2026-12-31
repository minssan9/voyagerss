import { beforeEach, describe, expect, it, vi } from 'vitest'

const user = vi.hoisted(() => ({ accessToken: 'tok' as string | null, logout: vi.fn(async () => undefined) }))
vi.mock('@/stores/common/store_user', () => ({ useUserStore: () => user }))
vi.mock('@/router', () => ({ default: {} }))

import { Notify } from 'quasar'
import service from '@/api/common/axios-voyagerss'
import { getJudgeImage, listJudgeRecords, openCamStream } from './api-vision'

const fetchMock = vi.fn<(req: Request) => Promise<Response>>()

describe('vision api auth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('fetch', fetchMock)
    Notify.create = vi.fn()
    service.defaults.adapter = 'fetch'
    service.defaults.baseURL = 'http://localhost/api'
  })

  it('sends the login token for records, images and the camera stream', async () => {
    fetchMock.mockImplementation(async (req) => {
      expect(req.headers.get('authorization')).toBe('Bearer tok')
      if (req.url.endsWith('/records')) return Response.json({ result: 'SUCCESS', message: '', data: [] })
      if (req.url.includes('/images/')) return new Response('x', { headers: { 'Content-Type': 'image/jpeg' } })
      return new Response('x', { headers: { 'Content-Type': 'multipart/x-mixed-replace; boundary=frame' } })
    })
    expect((await listJudgeRecords()).result).toBe('SUCCESS')
    expect(await getJudgeImage('a.jpg')).not.toBeNull()
    expect(await openCamStream(new AbortController().signal)).not.toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('does not treat a JSON error body as an image or a stream', async () => {
    fetchMock.mockImplementation(async () => Response.json({ result: 'ERROR', message: 'down', data: null }))
    expect(await getJudgeImage('a.jpg')).toBeNull()
    expect(await openCamStream(new AbortController().signal)).toBeNull()
  })

  it('logs out on 401 like other pages and marks the response as denied', async () => {
    fetchMock.mockImplementation(async () => Response.json({ message: 'No auth token' }, { status: 401 }))
    expect(await listJudgeRecords()).toMatchObject({ result: 'ERROR', message: 'No auth token', denied: true })
    expect(await openCamStream(new AbortController().signal)).toBeNull()
    expect(user.logout).toHaveBeenCalledTimes(2)
  })

  it('shows no error when the stream is cancelled while connecting', async () => {
    fetchMock.mockImplementation((req) => new Promise((_, reject) => {
      req.signal.addEventListener('abort', () => reject(req.signal.reason))
    }))
    const ctrl = new AbortController()
    const opening = openCamStream(ctrl.signal)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    ctrl.abort()
    expect(await opening).toBeNull()
    expect(Notify.create).not.toHaveBeenCalled()
  })
})
