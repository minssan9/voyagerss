export type ChartSymbolKind = 'fix' | 'navaid' | 'rwy' | 'airport' | 'other';

export interface PctSymbol {
  kind: ChartSymbolKind;
  label: string;
  xPct: number;
  yPct: number;
  conf?: number;
  meta?: Record<string, unknown>;
}

const KINDS = new Set<ChartSymbolKind>(['fix', 'navaid', 'rwy', 'airport', 'other']);

export function pctToPx(xPct: number, yPct: number, width: number, height: number): { pxX: number; pxY: number } {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const pxX = Math.round((Math.min(100, Math.max(0, xPct)) / 100) * (w - 1));
  const pxY = Math.round((Math.min(100, Math.max(0, yPct)) / 100) * (h - 1));
  return { pxX, pxY };
}

export function parseJudgeSymbolsPayload(raw: unknown): PctSymbol[] {
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;
  let list: unknown = obj.symbols;
  if (!Array.isArray(list) && typeof obj.text === 'string') {
    try {
      list = JSON.parse(obj.text);
    } catch {
      list = undefined;
    }
  }
  if (!Array.isArray(list) && typeof obj.answer === 'string') {
    try {
      list = JSON.parse(obj.answer);
    } catch {
      list = undefined;
    }
  }
  if (!Array.isArray(list)) return [];
  const out: PctSymbol[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const kind = String(row.kind ?? 'other').toLowerCase() as ChartSymbolKind;
    const label = String(row.label ?? '').trim();
    const xPct = Number(row.xPct);
    const yPct = Number(row.yPct);
    if (!label || !Number.isFinite(xPct) || !Number.isFinite(yPct)) continue;
    out.push({
      kind: KINDS.has(kind) ? kind : 'other',
      label,
      xPct,
      yPct,
      conf: typeof row.conf === 'number' ? row.conf : undefined,
      meta: row.meta && typeof row.meta === 'object' ? (row.meta as Record<string, unknown>) : undefined,
    });
  }
  return out;
}

const STOP = new Set([
  'THE','AND','FOR','PDF','FAA','NOTAM','ATC','WHEN','THEN','DOES','HOLD','TURN','TAKEOFF','MINIMUMS',
  'OBSTACLE','FIELD','DEC','RADAR','METER','FROM','WITH','THIS','THAT','AREA','PROCEDURE','APPROACH',
  'DEPARTURE','AIRPORT','CHART','PAGE','SEE','NOTE','NOTES','ALT','ELEV','MSL','AGL','ASR','VGSI',
  'FEET','TOWER','ALL','GND','FBO','CAT','SEC','INT','VIA','USE','SET','MAX','MIN','NM','KT',
]);

/** Classify OCR token into chart symbol kind. */
export function classifyChartLabel(raw: string): { kind: ChartSymbolKind; label: string } | null {
  const label = raw.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!label || label.length > 24 || STOP.has(label)) return null;
  if (/^RWY?\s*\d{1,2}[LCR]?$/.test(label)) return { kind: 'rwy', label };
  // Bare runway numbers need two digits (01–36) to cut OCR noise like "1".
  if (/^(0[1-9]|[12]\d|3[0-6])[LCR]?$/.test(label)) return { kind: 'rwy', label };
  if (/^(VOR|VORTAC|NDB|DME|TACAN|ILS|LOC|GPS|RNAV)$/.test(label)) return { kind: 'navaid', label };
  // 3–5 letter fixes / idents (skip pure stopwords above)
  if (/^[A-Z]{3,5}$/.test(label)) return { kind: 'fix', label };
  // named waypoints like HABUK1 / AL09
  if (/^[A-Z]{2,5}\d{1,3}[A-Z]?$/.test(label) || /^[A-Z]\d{1,3}[A-Z]$/.test(label)) {
    return { kind: 'fix', label };
  }
  return null;
}

/** Parse tesseract TSV stdout into percent-based symbols (image pixel size required). */
export function parseTesseractTsv(tsv: string, width: number, height: number): PctSymbol[] {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const lines = tsv.split(/\r?\n/).slice(1);
  const out: PctSymbol[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const cols = line.split('\t');
    if (cols.length < 12) continue;
    const conf = Number(cols[10]);
    const text = cols[11] ?? '';
    if (!Number.isFinite(conf) || conf < 40) continue;
    const classified = classifyChartLabel(text);
    if (!classified) continue;
    const left = Number(cols[6]);
    const top = Number(cols[7]);
    const boxW = Number(cols[8]);
    const boxH = Number(cols[9]);
    if (![left, top, boxW, boxH].every(Number.isFinite)) continue;
    const cx = left + boxW / 2;
    const cy = top + boxH / 2;
    const xPct = (cx / w) * 100;
    const yPct = (cy / h) * 100;
    const key = `${classified.kind}:${classified.label}:${Math.round(xPct)}:${Math.round(yPct)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: classified.kind, label: classified.label, xPct, yPct, conf: conf / 100 });
    if (out.length >= 80) break;
  }
  return out;
}