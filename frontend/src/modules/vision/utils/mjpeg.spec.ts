import { describe, expect, it } from 'vitest'
import { takeLatestJpeg } from './mjpeg'

const jpeg = (n: number) => [0xff, 0xd8, n, 0xff, 0xd9]
const header = [...new TextEncoder().encode('--frame\r\n\r\n')]

describe('takeLatestJpeg', () => {
  it('returns the newest complete frame and keeps the partial one', () => {
    const { frame, rest } = takeLatestJpeg(new Uint8Array([...header, ...jpeg(1), ...header, ...jpeg(2), 0xff, 0xd8, 3]))
    expect([...frame!]).toEqual(jpeg(2))
    expect([...rest]).toEqual([0xff, 0xd8, 3])
  })

  it('finds a frame whose markers were split across chunks', () => {
    const first = takeLatestJpeg(new Uint8Array([...header, 0xff]))
    expect(first.frame).toBeNull()
    const second = takeLatestJpeg(new Uint8Array([...first.rest, 0xd8, 7, 0xff, 0xd9]))
    expect([...second.frame!]).toEqual(jpeg(7))
  })
})
