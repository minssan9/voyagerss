import { describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import { installComponentClipboard } from './component-clipboard'

vi.mock('quasar', () => ({ Notify: { create: vi.fn() } }))

describe('component clipboard', () => {
  it('copies on macOS Ctrl+Shift+click, which arrives as contextmenu', () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const target = document.body.appendChild(document.createElement('div'))
    Object.assign(target, { __vueParentComponent: { type: { __file: '/repo/frontend/src/A.vue' } } })
    const remove = installComponentClipboard({} as Router)

    const chord = { bubbles: true, cancelable: true, ctrlKey: true, shiftKey: true }
    const down = new MouseEvent('mousedown', chord)
    target.dispatchEvent(down)
    target.dispatchEvent(new MouseEvent('contextmenu', chord))

    expect(down.defaultPrevented).toBe(true)
    expect(writeText).toHaveBeenCalledExactlyOnceWith('frontend/src/A.vue')
    remove?.()
    target.remove()
  })
})
