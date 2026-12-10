import type { FaaAirportCharts, FaaCycle } from '../api/faa-charts'
import type { ChartPlatePayload } from './chart-georef'

const DB_NAME = 'voyagerss-faa-charts'
const DB_VERSION = 2
const STORE = 'entries'
const INDEX_KEY = 'voy-faa-chart-cache-index'
const FAA_CYCLE_KEY = 'voy-faa-cycle'
const AIRPORT_CHARTS_PREFIX = 'voy-faa-airport-charts-'

export const CACHE_MAX_ENTRIES = 50
export const CACHE_MAX_BYTES = 100 * 1024 * 1024

export interface ChartCacheMeta {
  key: string
  ident: string
  cycle: string
  pdf: string
  code: string
  name: string
  savedAt: number
  bytes: number
  hasPdf?: boolean
}

export interface CachedChartRecord {
  meta: ChartCacheMeta
  plate: ChartPlatePayload
  raster: Blob
  pdfBlob?: Blob
}

export function chartCacheKey(cycle: string, pdf: string): string {
  return `${cycle}:${String(pdf).toUpperCase()}`
}

function readIndex(): ChartCacheMeta[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(INDEX_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ChartCacheMeta[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeIndex(index: ChartCacheMeta[]) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(INDEX_KEY, JSON.stringify(index))
}

/** Pure FIFO eviction: returns keys to delete before inserting/updating one entry. */
export function keysToEvictForInsert(
  index: ChartCacheMeta[],
  incoming: { key: string; bytes: number },
): string[] {
  const without = index.filter((e) => e.key !== incoming.key)
  let totalBytes = without.reduce((s, e) => s + e.bytes, 0) + incoming.bytes
  let count = without.length + 1
  const sorted = [...without].sort((a, b) => a.savedAt - b.savedAt)
  const remove: string[] = []
  for (const entry of sorted) {
    if (count <= CACHE_MAX_ENTRIES && totalBytes <= CACHE_MAX_BYTES) break
    remove.push(entry.key)
    totalBytes -= entry.bytes
    count -= 1
  }
  return remove
}

function slimPlate(plate: ChartPlatePayload): ChartPlatePayload {
  return {
    id: plate.id,
    cycle: plate.cycle,
    pdf: plate.pdf,
    ident: plate.ident,
    code: plate.code,
    status: plate.status,
    width: plate.width,
    height: plate.height,
    symbols: plate.symbols,
    georef: plate.georef,
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'))
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'meta.key' })
      }
    }
    req.onsuccess = () => resolve(req.result)
  })
}

async function idbDelete(key: string) {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => reject(tx.error)
    tx.objectStore(STORE).delete(key)
  })
}

async function idbPut(record: CachedChartRecord) {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => reject(tx.error)
    tx.objectStore(STORE).put(record)
  })
}

async function idbGet(key: string): Promise<CachedChartRecord | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    tx.onerror = () => reject(tx.error)
    const req = tx.objectStore(STORE).get(key)
    req.onsuccess = () => {
      db.close()
      resolve((req.result as CachedChartRecord | undefined) ?? null)
    }
    req.onerror = () => reject(req.error)
  })
}

export function listCachedChartMeta(): ChartCacheMeta[] {
  return [...readIndex()].sort((a, b) => b.savedAt - a.savedAt)
}

export function isChartOverlayCached(cycle: string, pdf: string): boolean {
  const key = chartCacheKey(cycle, pdf)
  return readIndex().some((e) => e.key === key)
}

export function isChartPdfBlobCached(cycle: string, pdf: string, ident?: string): boolean {
  const key = chartCacheKey(cycle, pdf)
  const direct = readIndex().find((e) => e.key === key)
  if (direct?.hasPdf) return true
  if (!ident) return false
  const id = ident.toUpperCase()
  const p = String(pdf).toUpperCase()
  return readIndex().some((e) => e.ident === id && e.pdf === p && e.hasPdf)
}

export function saveFaaCycle(cycle: FaaCycle): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(FAA_CYCLE_KEY, JSON.stringify(cycle))
  } catch {
    // quota
  }
}

export function loadFaaCycle(): FaaCycle | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(FAA_CYCLE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as FaaCycle
  } catch {
    return null
  }
}

export function saveAirportCharts(ident: string, data: FaaAirportCharts): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(`${AIRPORT_CHARTS_PREFIX}${ident.toUpperCase()}`, JSON.stringify(data))
  } catch {
    // quota
  }
}

export function loadAirportCharts(ident: string): FaaAirportCharts | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(`${AIRPORT_CHARTS_PREFIX}${ident.toUpperCase()}`)
    if (!raw) return null
    return JSON.parse(raw) as FaaAirportCharts
  } catch {
    return null
  }
}

/** When airport meta is missing, build a chart list from overlay cache entries for this ident. */
export function airportChartsFromOverlayCache(ident: string): FaaAirportCharts | null {
  const id = ident.toUpperCase()
  const entries = readIndex().filter((e) => e.ident === id)
  if (!entries.length) return null
  const cycleMeta = loadFaaCycle()
  const cycle = entries[0].cycle
  return {
    ident: id,
    cycle,
    effective: cycleMeta?.effective ?? '',
    nextEffective: cycleMeta?.nextEffective ?? '',
    supplementCycle: cycleMeta?.supplementCycle ?? '',
    vfrEdition: cycleMeta?.vfrEdition ?? '',
    charts: entries.map((e) => ({
      code: e.code,
      name: e.name,
      pdf: e.pdf,
      action: '',
    })),
  }
}

export async function saveChartToCache(input: {
  ident: string
  cycle: string
  pdf: string
  code: string
  name: string
  plate: ChartPlatePayload
  raster: Blob
  pdfBlob?: Blob
}): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const key = chartCacheKey(input.cycle, input.pdf)
  const bytes = input.raster.size + (input.pdfBlob?.size ?? 0)
  const meta: ChartCacheMeta = {
    key,
    ident: input.ident.toUpperCase(),
    cycle: input.cycle,
    pdf: input.pdf.toUpperCase(),
    code: input.code,
    name: input.name,
    savedAt: Date.now(),
    bytes,
    hasPdf: Boolean(input.pdfBlob?.size),
  }
  let index = readIndex()
  const evict = keysToEvictForInsert(index, { key, bytes })
  for (const k of evict) {
    await idbDelete(k).catch(() => {})
    index = index.filter((e) => e.key !== k)
  }
  index = index.filter((e) => e.key !== key)
  index.push(meta)
  writeIndex(index)
  await idbPut({
    meta,
    plate: slimPlate(input.plate),
    raster: input.raster,
    pdfBlob: input.pdfBlob,
  })
}

export async function loadChartFromCache(cycle: string, pdf: string): Promise<CachedChartRecord | null> {
  if (typeof indexedDB === 'undefined') return null
  const key = chartCacheKey(cycle, pdf)
  if (!readIndex().some((e) => e.key === key)) return null
  try {
    return await idbGet(key)
  } catch {
    return null
  }
}

export async function loadChartFromCacheByIdentPdf(
  ident: string,
  pdf: string,
): Promise<CachedChartRecord | null> {
  if (typeof indexedDB === 'undefined') return null
  const id = ident.toUpperCase()
  const p = String(pdf).toUpperCase()
  const hit = readIndex()
    .filter((e) => e.ident === id && e.pdf === p)
    .sort((a, b) => b.savedAt - a.savedAt)[0]
  if (!hit) return null
  try {
    return await idbGet(hit.key)
  } catch {
    return null
  }
}

export async function getCachedPdfObjectUrl(
  cycle: string,
  pdf: string,
  ident?: string,
): Promise<string | null> {
  let record = await loadChartFromCache(cycle, pdf)
  if (!record?.pdfBlob?.size && ident) {
    record = await loadChartFromCacheByIdentPdf(ident, pdf)
  }
  if (!record?.pdfBlob?.size) return null
  return URL.createObjectURL(record.pdfBlob)
}

export function revokeCachedPdfObjectUrl(url: string) {
  URL.revokeObjectURL(url)
}

export function cachedChartCount(): number {
  return readIndex().length
}

export function cachedChartCountForIdent(ident: string): number {
  const id = ident.toUpperCase()
  return readIndex().filter((e) => e.ident === id).length
}