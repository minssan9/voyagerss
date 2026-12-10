import { describe, expect, it } from 'vitest'
import { preferredChartCodeForPhase } from './flight-phase'

describe('flight-phase', () => {
  it('maps phases to preferred chart group codes', () => {
    expect(preferredChartCodeForPhase('taxi')).toBe('APD')
    expect(preferredChartCodeForPhase('departure')).toBe('DP')
    expect(preferredChartCodeForPhase('approach')).toBe('IAP')
    expect(preferredChartCodeForPhase('enroute')).toBeNull()
    expect(preferredChartCodeForPhase('unknown')).toBeNull()
  })
})