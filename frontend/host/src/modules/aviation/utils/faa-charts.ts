import airports from '../data/klgc-airports.json'

export type Airport = (typeof airports)[number]

export const AIRPORTS: Airport[] = airports

export const DISTANCE_BANDS = [
  { key: '0-30', max: 30 },
  { key: '30-60', max: 60 },
  { key: '60-100', max: 100 }
] as const

const KLGC = { lat: 33.0094, lon: -85.0726 }

// Official FAA sectional GeoTIFF bounds (W, E, S, N) incl. collar, so neighbouring charts overlap like the paper editions.
const SECTIONALS = [
  { name: 'Atlanta', w: -89.24, e: -80.75, s: 31.82, n: 36.62 },
  { name: 'Jacksonville', w: -85.88, e: -78.43, s: 27.49, n: 32.28 },
  { name: 'New_Orleans', w: -91.89, e: -84.44, s: 27.5, n: 32.27 }
]

export const displayIdent = (a: Airport) => a.icao || a.id

export function filterAirports(list: Airport[], query: string, state: string): Airport[] {
  const q = query.trim().toUpperCase()
  return list.filter(
    (a) =>
      (!state || a.st === state) &&
      (!q || a.id.includes(q) || a.icao.includes(q) || a.name.includes(q) || a.city.includes(q))
  )
}

function bandIndex(d: number) {
  const i = DISTANCE_BANDS.findIndex((band) => d < band.max)
  return i < 0 ? DISTANCE_BANDS.length - 1 : i
}

export function groupByDistance(list: Airport[]) {
  return DISTANCE_BANDS.map((band, i) => ({ key: band.key, airports: list.filter((a) => bandIndex(a.d) === i) })).filter(
    (g) => g.airports.length
  )
}

/** shortcut: position is projected from KLGC distance/bearing (flat-earth, bearing assumed true), fine within 100 NM. */
export function sectionalsFor(a: Pick<Airport, 'd' | 'b'>): string[] {
  const rad = (a.b * Math.PI) / 180
  const lat = KLGC.lat + (a.d * Math.cos(rad)) / 60
  const lon = KLGC.lon + (a.d * Math.sin(rad)) / (60 * Math.cos((KLGC.lat * Math.PI) / 180))
  return SECTIONALS.filter((s) => lat >= s.s && lat <= s.n && lon >= s.w && lon <= s.e).map((s) => s.name)
}

export const sectionalUrl = (name: string, vfrEdition: string, kind: 'pdf' | 'zip') =>
  kind === 'pdf'
    ? `https://aeronav.faa.gov/visual/${vfrEdition}/PDFs/${name}.pdf`
    : `https://aeronav.faa.gov/visual/${vfrEdition}/sectional-files/${name}.zip`

export const chartSupplementUrl = (ident: string, supplementCycle: string) =>
  `https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/dafd/search/results/?cycle=${supplementCycle}&ident=${ident}`

export const dtppSearchUrl = (ident: string, cycle: string) =>
  `https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/dtpp/search/results/?cycle=${cycle}&ident=${ident}`

/** d-TPP chart_code display order. */
export const CHART_GROUPS = ['APD', 'HOT', 'LAH', 'MIN', 'ODP', 'DP', 'STR', 'IAP', 'DAU'] as const

export function groupCharts<T extends { code: string }>(charts: T[]) {
  const order = (code: string) => {
    const i = (CHART_GROUPS as readonly string[]).indexOf(code)
    return i < 0 ? CHART_GROUPS.length : i
  }
  const codes = [...new Set(charts.map((c) => c.code))].sort((a, b) => order(a) - order(b))
  return codes.map((code) => ({ code, charts: charts.filter((c) => c.code === code) }))
}
