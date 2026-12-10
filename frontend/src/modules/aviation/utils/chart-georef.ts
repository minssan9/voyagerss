export interface ChartGeorefCorner {
  pxX: number
  pxY: number
  lat: number
  lon: number
}

export interface ChartPlateSymbol {
  id: string
  kind: string
  label: string
  pxX: number
  pxY: number
  lat?: number | string | null
  lon?: number | string | null
}

export interface ChartPlatePayload {
  id: string
  cycle: string
  pdf: string
  ident?: string | null
  code?: string | null
  status: string
  width?: number | null
  height?: number | null
  symbols?: ChartPlateSymbol[]
  georef?: { corners: unknown; notes?: string | null } | null
}

export function num(v: unknown): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string') return Number(v)
  return NaN
}

export function parseGeorefCorners(raw: unknown, width?: number, height?: number): ChartGeorefCorner[] | null {
  if (!Array.isArray(raw) || raw.length < 3) return null
  const corners = raw
    .map((c) => ({
      pxX: num((c as ChartGeorefCorner).pxX),
      pxY: num((c as ChartGeorefCorner).pxY),
      lat: num((c as ChartGeorefCorner).lat),
      lon: num((c as ChartGeorefCorner).lon),
    }))
    .filter((c) => [c.pxX, c.pxY, c.lat, c.lon].every(Number.isFinite))
  if (corners.length < 3) return null
  return corners
}

type GridCorners = {
  nw: ChartGeorefCorner
  ne: ChartGeorefCorner
  sw: ChartGeorefCorner
  se: ChartGeorefCorner
  width: number
  height: number
}

function gridFromCorners(corners: ChartGeorefCorner[], width?: number, height?: number): GridCorners | null {
  const w = width && width > 0 ? width : Math.max(...corners.map((c) => c.pxX))
  const h = height && height > 0 ? height : Math.max(...corners.map((c) => c.pxY))
  if (!(w > 0 && h > 0)) return null
  const byKey = (pxX: number, pxY: number) =>
    corners.find((c) => c.pxX === pxX && c.pxY === pxY) ??
    corners.reduce((best, c) => {
      const d = Math.hypot(c.pxX - pxX, c.pxY - pxY)
      return !best || d < best.d ? { c, d } : best
    }, null as { c: ChartGeorefCorner; d: number } | null)?.c
  const nw = byKey(0, 0) ?? corners[0]
  const sw = byKey(0, h) ?? corners[1]
  const ne = byKey(w, 0) ?? corners[2]
  const se = byKey(w, h) ?? corners[3] ?? corners[corners.length - 1]
  return { nw, ne, sw, se, width: w, height: h }
}

function bilinear(
  u: number,
  v: number,
  nw: ChartGeorefCorner,
  ne: ChartGeorefCorner,
  sw: ChartGeorefCorner,
  se: ChartGeorefCorner,
): { lat: number; lon: number } {
  const lat =
    (1 - u) * (1 - v) * nw.lat + u * (1 - v) * ne.lat + (1 - u) * v * sw.lat + u * v * se.lat
  const lon =
    (1 - u) * (1 - v) * nw.lon + u * (1 - v) * ne.lon + (1 - u) * v * sw.lon + u * v * se.lon
  return { lat, lon }
}

export function pxToLatLng(
  pxX: number,
  pxY: number,
  corners: ChartGeorefCorner[],
  width?: number,
  height?: number,
): { lat: number; lon: number } | null {
  const grid = gridFromCorners(corners, width, height)
  if (!grid) return null
  const u = pxX / grid.width
  const v = pxY / grid.height
  if (![u, v].every(Number.isFinite)) return null
  return bilinear(u, v, grid.nw, grid.ne, grid.sw, grid.se)
}

export function latLngToPx(
  lat: number,
  lon: number,
  corners: ChartGeorefCorner[],
  width?: number,
  height?: number,
): { pxX: number; pxY: number } | null {
  const grid = gridFromCorners(corners, width, height)
  if (!grid) return null
  let bestU = 0.5
  let bestV = 0.5
  let bestErr = Infinity
  const steps = 20
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const u = i / steps
      const v = j / steps
      const p = bilinear(u, v, grid.nw, grid.ne, grid.sw, grid.se)
      const err = (p.lat - lat) ** 2 + (p.lon - lon) ** 2
      if (err < bestErr) {
        bestErr = err
        bestU = u
        bestV = v
      }
    }
  }
  for (let iter = 0; iter < 12; iter++) {
    const delta = 0.5 ** (iter + 2)
    for (const [du, dv] of [
      [0, 0],
      [delta, 0],
      [-delta, 0],
      [0, delta],
      [0, -delta],
    ]) {
      const u = Math.min(1, Math.max(0, bestU + du))
      const v = Math.min(1, Math.max(0, bestV + dv))
      const p = bilinear(u, v, grid.nw, grid.ne, grid.sw, grid.se)
      const err = (p.lat - lat) ** 2 + (p.lon - lon) ** 2
      if (err < bestErr) {
        bestErr = err
        bestU = u
        bestV = v
      }
    }
  }
  return { pxX: bestU * grid.width, pxY: bestV * grid.height }
}

export function latLngBoundsFromCorners(corners: ChartGeorefCorner[]): [[number, number], [number, number]] {
  const lats = corners.map((c) => c.lat)
  const lons = corners.map((c) => c.lon)
  const south = Math.min(...lats)
  const north = Math.max(...lats)
  const west = Math.min(...lons)
  const east = Math.max(...lons)
  return [
    [south, west],
    [north, east],
  ]
}

export function hasGeoref(plate: ChartPlatePayload | null | undefined): ChartGeorefCorner[] | null {
  if (!plate?.georef?.corners) return null
  return parseGeorefCorners(plate.georef.corners, plate.width ?? undefined, plate.height ?? undefined)
}