import { describe, expect, it } from 'vitest'
import { toApiDateTime } from '@/modules/workschd/api/api-task'

describe('api-task datetime conversion', () => {
  it('converts datetime-local style value to ISO with zone', () => {
    const iso = toApiDateTime('2026-06-15T08:30')
    expect(iso).toBeTruthy()
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    const parsed = new Date(iso!)
    expect(parsed.getHours()).toBe(8)
    expect(parsed.getMinutes()).toBe(30)
  })
})