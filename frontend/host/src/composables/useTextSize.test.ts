import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import {
  STORAGE_KEY_TEXT_SIZE,
  applyTextSizeZoom,
  readStoredTextSize,
} from '@/composables/useTextSize'

describe('useTextSize', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY_TEXT_SIZE)
    document.documentElement.style.removeProperty('--voy-text-zoom')
  })

  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY_TEXT_SIZE)
  })

  it('defaults to 1 for invalid stored value', () => {
    localStorage.setItem(STORAGE_KEY_TEXT_SIZE, '2')
    expect(readStoredTextSize()).toBe(1)
  })

  it('applies zoom css variable', () => {
    applyTextSizeZoom(1.3)
    expect(document.documentElement.style.getPropertyValue('--voy-text-zoom')).toBe('1.3')
  })
})