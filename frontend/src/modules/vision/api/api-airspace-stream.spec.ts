import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const user = vi.hoisted(() => ({ accessToken: 'tok' as string | null, logout: vi.fn(async () => undefined) }))
vi.mock('@/stores/common/store_user', () => ({ useUserStore: () => user }))
vi.mock('@/router', () => ({ default: {} }))

import { Notify } from 'quasar'
import service from '@/api/common/axios-voyagerss'
import { openAirspaceStream } from './api-airspace'

const fetchMock = vi.fn<(req: Request) => Promise<Response>>()
const handlers = { onSnapshot: vi.fn(), onEvent: vi.fn(), onCommand: vi.fn(), onConnection: vi.fn() }
const settle = () => vi.advanceTimersByTimeAsync(0)

function sse() {
  let push!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (push = c) })
  const bytes = (text: string) => new TextEncoder().encode(text)
  return {
    response: new Response(body, { headers: { 'Content-Type': 'text/event-stream' } }),
    write: (chunk: string | Uint8Array) => push.enqueue(typeof chunk === 'string' ? bytes(chunk) : chunk),
    end: () => push.close(),
    bytes,
  }
}

describe('openAirspaceStream', () => {
  let close: () => void = () => undefined
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    user.logout.mockResolvedValue(undefined)
    vi.stubGlobal('fetch', fetchMock)
    Notify.create = vi.fn()
    service.defaults.baseURL = 'http://localhost/api'
  })
  afterEach(() => {
    close()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('sends the token in the header only and reads messages split across chunks', async () => {
    const s = sse()
    fetchMock.mockResolvedValue(s.response)
    close = openAirspaceStream(handlers)
    await settle()
    const req = fetchMock.mock.calls[0][0]
    expect(req.url).toBe('http://localhost/api/airspace/stream')
    expect(req.headers.get('authorization')).toBe('Bearer tok')

    const event = s.bytes('event: event\ndata: {"seq":1,"label":"드론"}\n\n')
    s.write(': ping\n\nevent: snapshot\nda')
    s.write('ta: {"ts":5}\n\n')
    s.write(event.slice(0, 40))
    s.write(event.slice(40))
    s.write('event: command\ndata: {"seq":2}\n\n')
    await settle()
    expect(handlers.onSnapshot.mock.calls).toEqual([[{ ts: 5 }]])
    expect(handlers.onEvent.mock.calls).toEqual([[{ seq: 1, label: '드론' }]])
    expect(handlers.onCommand.mock.calls).toEqual([[{ seq: 2 }]])
  })

  it('keeps the stream open when a handler throws', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const s = sse()
    fetchMock.mockResolvedValue(s.response)
    handlers.onEvent.mockImplementationOnce(() => {
      throw new TypeError('Illegal constructor')
    })
    close = openAirspaceStream(handlers)
    await settle()
    s.write('event: event\ndata: {"seq":1}\n\nevent: event\ndata: {"seq":2}\n\n')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(handlers.onEvent).toHaveBeenLastCalledWith({ seq: 2 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(logged).toHaveBeenCalledTimes(1)
    logged.mockRestore()
  })

  it('reconnects after the stream ends and after a failed connection', async () => {
    const first = sse()
    fetchMock.mockResolvedValueOnce(first.response)
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetchMock.mockResolvedValueOnce(sse().response)
    close = openAirspaceStream(handlers)
    await settle()
    first.end()
    await vi.advanceTimersByTimeAsync(3000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(3000)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(handlers.onConnection).toHaveBeenLastCalledWith(true)
  })

  it.each([401, 403])('does not reconnect after %i', async (status) => {
    fetchMock.mockResolvedValue(Response.json({ message: 'no' }, { status }))
    close = openAirspaceStream(handlers)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(user.logout).toHaveBeenCalledTimes(status === 401 ? 1 : 0)
  })

  it('close aborts an open stream, a pending connection and a pending retry', async () => {
    fetchMock.mockResolvedValueOnce(sse().response)
    openAirspaceStream(handlers)()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(handlers.onConnection).not.toHaveBeenCalled()

    fetchMock.mockReset()
    fetchMock.mockResolvedValueOnce(sse().response)
    const closeOpen = openAirspaceStream(handlers)
    await settle()
    closeOpen()
    expect(fetchMock.mock.calls[0][0].signal.aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fetchMock.mockReset()
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const closeRetrying = openAirspaceStream(handlers)
    await settle()
    closeRetrying()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
