import { describe, expect, it } from 'vitest'
import { parseRadioPhrase } from './radio-phrase-parse'

describe('radio-phrase-parse', () => {
  it('detects taxi and ground phrases', () => {
    expect(parseRadioPhrase('taxi via alpha hold short')).toBe('taxi')
    expect(parseRadioPhrase('Ground, ready to push')).toBe('taxi')
  })

  it('detects departure and approach', () => {
    expect(parseRadioPhrase('cleared for takeoff runway 31')).toBe('departure')
    expect(parseRadioPhrase('cleared ILS approach runway 13')).toBe('approach')
  })

  it('returns unknown for empty or unrelated text', () => {
    expect(parseRadioPhrase('')).toBe('unknown')
    expect(parseRadioPhrase('good morning')).toBe('unknown')
  })
})