import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/locales/i18n'

const open = vi.hoisted(() => vi.fn())
vi.mock('@/modules/vision/api/api-airspace', () => ({ openAirspaceCamera: open }))

import AirspaceCameraPanel from './AirspaceCameraPanel.vue'

const signals: AbortSignal[] = []
/** A stream that stays open until it is aborted, like the MJPEG relay. */
function openForever(signal: AbortSignal) {
  signals.push(signal)
  const stream = new ReadableStream<Uint8Array>({
    start: (c) => signal.addEventListener('abort', () => c.error(new Error('aborted'))),
  })
  return Promise.resolve({ stream, denied: false })
}
const render = () => mount(AirspaceCameraPanel, { props: { live: true }, global: { plugins: [i18n], stubs: { QIcon: true } } })

describe('AirspaceCameraPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    open.mockReset()
    signals.length = 0
  })
  afterEach(() => vi.useRealTimers())

  it('retries a lost stream every 2s but not after 401/403', async () => {
    open.mockResolvedValueOnce({ stream: null, denied: false }).mockResolvedValue({ stream: null, denied: true })
    const wrapper = render()
    await vi.advanceTimersByTimeAsync(2000)
    expect(open).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(open).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('keeps one stream when the camera drops and returns, and closes it on unmount', async () => {
    open.mockImplementation(openForever)
    const wrapper = render()
    await vi.advanceTimersByTimeAsync(0)
    await wrapper.setProps({ live: false })
    expect(signals[0].aborted).toBe(true)
    await wrapper.setProps({ live: true })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(signals.map((s) => s.aborted)).toEqual([true, false])

    wrapper.unmount()
    expect(signals[1].aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(open).toHaveBeenCalledTimes(2)
  })
})
