import { describe, expect, it } from 'vitest'
import { clampToViewport, parseStoredPosition } from './useViewportDraggable'

describe('useViewportDraggable helpers', () => {
  it('parses stored position', () => {
    expect(parseStoredPosition(JSON.stringify({ x: 10, y: 20 }))).toEqual({ x: 10, y: 20 })
    expect(parseStoredPosition('bad')).toBeNull()
  })

  it('clamps within viewport', () => {
    const size = { width: 40, height: 40 }
    const vw = 100
    const vh = 80
    const original = { innerWidth: window.innerWidth, innerHeight: window.innerHeight }
    Object.defineProperty(window, 'innerWidth', { value: vw, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: vh, configurable: true })
    expect(clampToViewport(-5, 200, size.width, size.height)).toEqual({ x: 0, y: 40 })
    Object.defineProperty(window, 'innerWidth', { value: original.innerWidth, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: original.innerHeight, configurable: true })
  })
})