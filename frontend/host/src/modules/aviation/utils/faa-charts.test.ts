import { describe, expect, it } from 'vitest'
import { AIRPORTS, filterAirports, groupByDistance, groupCharts, sectionalsFor } from './faa-charts'

describe('faa-charts utils', () => {
  it('groups all seed airports into distance bands with no loss', () => {
    const groups = groupByDistance(AIRPORTS)
    expect(groups.map((g) => g.key)).toEqual(['0-30', '30-60', '60-100'])
    expect(groups.reduce((n, g) => n + g.airports.length, 0)).toBe(AIRPORTS.length)
    expect(groups[0].airports.map((a) => a.id)).toContain('AUO')
    expect(groups[1].airports.map((a) => a.id)).toContain('CSG')
  })

  it('filters by ident, ICAO, name and state', () => {
    expect(filterAirports(AIRPORTS, 'kcsg', '').map((a) => a.id)).toEqual(['CSG'])
    expect(filterAirports(AIRPORTS, 'auburn', '').map((a) => a.id)).toContain('AUO')
    expect(filterAirports(AIRPORTS, '', 'AL').every((a) => a.st === 'AL')).toBe(true)
  })

  it('maps airports to sectionals, including overlap near the 32N edge', () => {
    expect(sectionalsFor({ d: 0, b: 0 })).toEqual(['Atlanta'])
    // ~90 NM south of KLGC (≈31.5N) is below Atlanta, on the Jacksonville/New Orleans overlap near 85W.
    expect(sectionalsFor({ d: 90, b: 180 })).toEqual(['Jacksonville', 'New_Orleans'])
    // ~70 NM south (≈31.85N) sits in the Atlanta collar too.
    expect(sectionalsFor({ d: 70, b: 180 })).toEqual(['Atlanta', 'Jacksonville', 'New_Orleans'])
  })

  it('orders chart groups with the airport diagram first', () => {
    const groups = groupCharts([{ code: 'IAP' }, { code: 'MIN' }, { code: 'APD' }, { code: 'XYZ' }])
    expect(groups.map((g) => g.code)).toEqual(['APD', 'MIN', 'IAP', 'XYZ'])
  })
})
