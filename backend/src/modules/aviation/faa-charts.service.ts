import { Injectable, Logger } from '@nestjs/common';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const FAA_DTPP_BASE = 'https://aeronav.faa.gov/d-tpp';

const DAY_MS = 86_400_000;
const CYCLE_MS = 28 * DAY_MS;
// d-TPP 2612 effective 2026-11-26 0901Z; every cycle is anchor + 28k days.
const DTPP_ANCHOR = Date.UTC(2026, 10, 26, 9, 1);
// Chart Supplement / VFR sectional 56-day edition that started with d-TPP 2611 (2026-10-29 0901Z).
const VFR_ANCHOR = Date.UTC(2026, 9, 29, 9, 1);

export interface FaaChart {
  code: string;
  name: string;
  pdf: string;
  action: string;
}

export interface CycleInfo {
  cycle: string;
  effective: string;
  nextEffective: string;
  supplementCycle: string;
  vfrEdition: string;
}

function cycleId(effective: number): string {
  const year = new Date(effective).getUTCFullYear();
  const firstOfYear = Math.ceil((Date.UTC(year, 0, 1) - DTPP_ANCHOR) / CYCLE_MS);
  const n = Math.round((effective - DTPP_ANCHOR) / CYCLE_MS) - firstOfYear + 1;
  return `${String(year % 100).padStart(2, '0')}${String(n).padStart(2, '0')}`;
}

export function cycleAt(at: number): CycleInfo {
  const effective = DTPP_ANCHOR + Math.floor((at - DTPP_ANCHOR) / CYCLE_MS) * CYCLE_MS;
  const vfr = new Date(VFR_ANCHOR + Math.floor((at - VFR_ANCHOR) / (2 * CYCLE_MS)) * 2 * CYCLE_MS);
  const mm = String(vfr.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vfr.getUTCDate()).padStart(2, '0');
  return {
    cycle: cycleId(effective),
    effective: new Date(effective).toISOString(),
    nextEffective: new Date(effective + CYCLE_MS).toISOString(),
    supplementCycle: cycleId(vfr.getTime()),
    vfrEdition: `${mm}-${dd}-${vfr.getUTCFullYear()}`,
  };
}

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const tag = (record: string, name: string) => decode(new RegExp(`<${name}>([^<]*)</${name}>`).exec(record)?.[1] ?? '');

/** Indexes d-TPP_Metafile.xml by FAA airport ident (apt_ident, e.g. "LGC", "7A3"). */
export function parseMetafile(xml: string): Map<string, FaaChart[]> {
  const index = new Map<string, FaaChart[]>();
  for (const [, attrs, body] of xml.matchAll(/<airport_name ([^>]*)>([\s\S]*?)<\/airport_name>/g)) {
    const ident = /apt_ident="([^"]*)"/.exec(attrs)?.[1];
    if (!ident) continue;
    const charts = [...body.matchAll(/<record>([\s\S]*?)<\/record>/g)]
      .map(([, r]) => ({ code: tag(r, 'chart_code'), name: tag(r, 'chart_name'), pdf: tag(r, 'pdf_name'), action: tag(r, 'useraction') }))
      .filter((c) => c.pdf && c.action !== 'D');
    index.set(ident, [...(index.get(ident) ?? []), ...charts]);
  }
  return index;
}

export const isValidCycle = (cycle: string) => /^\d{4}$/.test(cycle);
export const isValidPdfName = (pdf: string) => /^[A-Z0-9_-]{1,40}\.PDF$/i.test(pdf);

@Injectable()
export class FaaChartsService {
  private readonly logger = new Logger(FaaChartsService.name);
  private cached?: { cycle: string; index: Promise<Map<string, FaaChart[]>> };

  currentCycle(now = Date.now()): CycleInfo {
    return cycleAt(now);
  }

  async getAirportCharts(ident: string, now = Date.now()) {
    let info = cycleAt(now);
    let index: Map<string, FaaChart[]>;
    try {
      index = await this.loadIndex(info.cycle);
    } catch (e: any) {
      // Metafile for a just-started cycle may lag; fall back to the previous cycle.
      this.logger.warn(`d-TPP ${info.cycle} metafile unavailable (${e.message}); trying previous cycle`);
      info = cycleAt(now - CYCLE_MS);
      index = await this.loadIndex(info.cycle);
    }
    return { ...info, ident, charts: index.get(ident) ?? [] };
  }

  private loadIndex(cycle: string): Promise<Map<string, FaaChart[]>> {
    if (this.cached?.cycle === cycle) return this.cached.index;
    const index = this.fetchIndex(cycle);
    this.cached = { cycle, index };
    index.catch(() => {
      if (this.cached?.index === index) this.cached = undefined;
    });
    return index;
  }

  private async fetchIndex(cycle: string): Promise<Map<string, FaaChart[]>> {
    const url = `${FAA_DTPP_BASE}/${cycle}/xml_data/d-TPP_Metafile.xml`;
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    const index = parseMetafile(await res.text());
    this.logger.log(`d-TPP ${cycle} metafile loaded: ${index.size} airports`);
    return index;
  }

  /** Serves from CHART_STORAGE_DIR when its mount is healthy, otherwise from FAA (and stores a copy when possible). */
  async getPdf(cycle: string, pdf: string): Promise<{ body: Buffer; source: 'storage' | 'faa' } | { status: number }> {
    const name = pdf.toUpperCase();
    const root = await this.storageRoot();
    if (root) {
      const cached = await this.storageOp('read', () => readFile(join(root, cycle, name)));
      if (cached) return { body: cached, source: 'storage' };
    }
    const res = await fetch(`${FAA_DTPP_BASE}/${cycle}/${name}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) return { status: res.status };
    const body = Buffer.from(await res.arrayBuffer());
    if (root) {
      void this.storageOp('write', async () => {
        const dir = join(root, cycle);
        // Non-recursive: never recreate the export root on local disk.
        await mkdir(dir).catch((e) => {
          if (e.code !== 'EEXIST') throw e;
        });
        const tmp = join(dir, `.${name}.${process.pid}.tmp`);
        await writeFile(tmp, body);
        await rename(tmp, join(dir, name));
        return true;
      });
    }
    return { body, source: 'faa' };
  }

  private storageState: 'unknown' | 'up' | 'down' = 'unknown';
  private storageCheckedAt = 0;

  /**
   * An unmounted NFS mount point is still an (empty, local) directory, so the export must contain
   * STORAGE_SENTINEL to prove it is the real share. Re-checked at most every STORAGE_RECHECK_MS.
   */
  private async storageRoot(): Promise<string | undefined> {
    const dir = process.env.CHART_STORAGE_DIR?.trim();
    if (!dir) return undefined;
    if (Date.now() - this.storageCheckedAt >= STORAGE_RECHECK_MS) {
      this.storageCheckedAt = Date.now();
      try {
        await withTimeout(stat(join(dir, STORAGE_SENTINEL)), STORAGE_TIMEOUT_MS);
        this.setStorageState('up', `Chart storage ready at ${dir}`);
      } catch (e: any) {
        this.setStorageState('down', `Chart storage ${dir} unavailable (${e.message}); streaming charts from FAA`);
      }
    }
    return this.storageState === 'up' ? dir : undefined;
  }

  private async storageOp<T>(op: 'read' | 'write', fn: () => Promise<T>): Promise<T | undefined> {
    try {
      return await withTimeout(fn(), STORAGE_TIMEOUT_MS);
    } catch (e: any) {
      if (op === 'read' && e.code === 'ENOENT') return undefined;
      // Mark the mount down so a hung NFS share does not tie up a libuv thread per request.
      this.storageCheckedAt = Date.now();
      this.setStorageState('down', `Chart storage ${op} failed (${e.message}); streaming charts from FAA`);
      return undefined;
    }
  }

  private setStorageState(state: 'up' | 'down', message: string) {
    if (state !== this.storageState) {
      if (state === 'up') this.logger.log(message);
      else this.logger.warn(message);
    }
    this.storageState = state;
  }
}

export const STORAGE_SENTINEL = '.voyagerss-chart-storage';
const STORAGE_TIMEOUT_MS = 3_000;
const STORAGE_RECHECK_MS = 60_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}
