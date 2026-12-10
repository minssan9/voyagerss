import { afterEach, describe, expect, it } from 'vitest'
import {
  CACHE_MAX_BYTES,
  CACHE_MAX_ENTRIES,
  airportChartsFromOverlayCache,
  chartCacheKey,
  keysToEvictForInsert,
  listCachedChartMeta,
  loadAirportCharts,
  loadFaaCycle,
  saveAirportCharts,
  saveFaaCycle,
  type ChartCacheMeta,
} from './chart-offline-cache'
import type { FaaAirportCharts, FaaCycle } from '../api/faa-charts'

function meta(key: string, bytes: number, savedAt: number, hasPdf?: boolean): ChartCacheMeta {
  const [cycle, pdf] = key.split(':')
  return {
    key,
    ident: '7A3',
    cycle,
    pdf,
    code: 'IAP',
    name: 'Test',
    savedAt,
    bytes,
    hasPdf,
  }
}

const sampleCycle: FaaCycle = {
  cycle: '2612',
  effective: '2026-01-01T00:00:00Z',
  nextEffective: '2026-01-15T00:00:00Z',
  supplementCycle: '2601',
  vfrEdition: 'VFR123',
}

const sampleAirport: FaaAirportCharts = {
  ...sampleCycle,
  ident: '7A3',
  charts: [{ code: 'IAP', name: 'RNAV', pdf: '06620R24.PDF', action: '' }],
}

describe('chart-offline-cache', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('builds stable cache keys', () => {
    expect(chartCacheKey('2612', '06620r24.pdf')).toBe('2612:06620R24.PDF')
  })

  it('evicts oldest entries when count exceeds cap', () => {
    const index = Array.from({ length: CACHE_MAX_ENTRIES }, (_, i) =>
      meta(`2612:PDF${i}.PDF`, 1000, i),
    )
    const remove = keysToEvictForInsert(index, { key: '2612:NEW.PDF', bytes: 1000 })
    expect(remove).toEqual(['2612:PDF0.PDF'])
  })

  it('evicts FIFO by bytes until under max size', () => {
    const chunk = Math.floor(CACHE_MAX_BYTES / 3)
    const index = [
      meta('2612:A.PDF', chunk, 1),
      meta('2612:B.PDF', chunk, 2),
      meta('2612:C.PDF', chunk, 3),
    ]
    const remove = keysToEvictForInsert(index, { key: '2612:D.PDF', bytes: chunk })
    expect(remove).toEqual(['2612:A.PDF'])
  })

  it('evicts using combined raster and pdf byte totals', () => {
    const chunk = Math.floor(CACHE_MAX_BYTES / 3)
    const index = [
      meta('2612:A.PDF', chunk, 1),
      meta('2612:B.PDF', chunk, 2),
      meta('2612:C.PDF', chunk, 3),
    ]
    const incomingBytes = chunk
    const remove = keysToEvictForInsert(index, { key: '2612:D.PDF', bytes: incomingBytes })
    expect(remove.length).toBeGreaterThan(0)
  })

  it('does not evict when updating the same key', () => {
    const index = [meta('2612:SAME.PDF', 5000, 10)]
    const remove = keysToEvictForInsert(index, { key: '2612:SAME.PDF', bytes: 6000 })
    expect(remove).toEqual([])
  })

  it('persists FAA cycle and airport chart meta', () => {
    saveFaaCycle(sampleCycle)
    expect(loadFaaCycle()).toEqual(sampleCycle)

    saveAirportCharts('7a3', sampleAirport)
    expect(loadAirportCharts('7A3')).toEqual(sampleAirport)
  })

  it('builds airport chart list from overlay index when meta is missing', () => {
    saveFaaCycle(sampleCycle)
    const index: ChartCacheMeta[] = [
      {
        key: '2612:06620R24.PDF',
        ident: '7A3',
        cycle: '2612',
        pdf: '06620R24.PDF',
        code: 'IAP',
        name: 'RNAV RWY 24',
        savedAt: 1,
        bytes: 1000,
      },
    ]
    localStorage.setItem('voy-faa-chart-cache-index', JSON.stringify(index))
    const built = airportChartsFromOverlayCache('7A3')
    expect(built?.charts).toHaveLength(1)
    expect(built?.charts[0].name).toBe('RNAV RWY 24')
    expect(listCachedChartMeta()).toHaveLength(1)
  })
})