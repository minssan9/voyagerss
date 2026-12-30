import { Injectable } from '@nestjs/common';
import { configService } from '../../../config/config-service';
import type { IndicatorSourceFetcher } from './indicator-source.interface';
import type { SourceFetchResult, SourceObservation } from '../invest.types';

export interface ParsedEcosSymbol {
  statCode: string;
  cycle: 'D' | 'M' | 'Q' | 'A';
  itemCode1: string;
  itemCode2?: string;
}

interface EcosResponse {
  StatisticSearch?: {
    list_total_count?: number;
    row?: Array<{
      TIME?: string;
      DATA_VALUE?: string;
    }>;
  };
  RESULT?: {
    CODE?: string;
    MESSAGE?: string;
  };
}

export function parseEcosSymbol(symbol: string): ParsedEcosSymbol {
  const parts = symbol.split(':').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 3) {
    throw new Error(`Invalid ECOS symbol "${symbol}". Expected STAT_CODE:CYCLE:ITEM_CODE (e.g. 161Y005:M:BBHS00)`);
  }
  const cycle = parts[1].toUpperCase();
  if (!['D', 'M', 'Q', 'A'].includes(cycle)) {
    throw new Error(`Unsupported ECOS cycle "${cycle}" in "${symbol}"`);
  }
  return {
    statCode: parts[0],
    cycle: cycle as ParsedEcosSymbol['cycle'],
    itemCode1: parts[2],
    itemCode2: parts[3],
  };
}

export function formatEcosPeriod(isoDate: string, cycle: ParsedEcosSymbol['cycle']): string {
  const year = isoDate.slice(0, 4);
  const month = isoDate.slice(5, 7);
  const day = isoDate.slice(8, 10);
  switch (cycle) {
    case 'D':
      return `${year}${month}${day}`;
    case 'M':
      return `${year}${month}`;
    case 'Q': {
      const quarter = Math.ceil(Number(month) / 3);
      return `${year}Q${quarter}`;
    }
    case 'A':
      return year;
  }
}

export function normalizeEcosTime(rawTime: string, cycle: ParsedEcosSymbol['cycle']): string | null {
  const cleaned = rawTime.trim();
  if (cycle === 'D' && /^\d{8}$/.test(cleaned)) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 6)}-${cleaned.slice(6, 8)}`;
  }
  if (cycle === 'M' && /^\d{6}$/.test(cleaned)) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 6)}-01`;
  }
  if (cycle === 'Q' && /^\d{4}Q[1-4]$/.test(cleaned)) {
    const year = cleaned.slice(0, 4);
    const q = Number(cleaned.slice(5, 6));
    const startMonth = String((q - 1) * 3 + 1).padStart(2, '0');
    return `${year}-${startMonth}-01`;
  }
  if (cycle === 'A' && /^\d{4}$/.test(cleaned)) {
    return `${cleaned}-01-01`;
  }
  return null;
}

export function parseEcosRows(
  rows: Array<{ TIME?: string; DATA_VALUE?: string }>,
  cycle: ParsedEcosSymbol['cycle'],
): SourceObservation[] {
  const out: SourceObservation[] = [];
  for (const row of rows) {
    if (!row.TIME || row.DATA_VALUE === undefined || row.DATA_VALUE === null) continue;
    const obsDate = normalizeEcosTime(String(row.TIME), cycle);
    if (!obsDate) continue;
    const numeric = Number(String(row.DATA_VALUE).replace(/,/g, '').trim());
    if (!Number.isFinite(numeric)) continue;
    out.push({
      obsDate,
      value: numeric,
      sourceRawDate: String(row.TIME),
    });
  }
  return out.sort((a, b) => a.obsDate.localeCompare(b.obsDate));
}

@Injectable()
export class EcosSource implements IndicatorSourceFetcher {
  readonly sourceType = 'ECOS' as const;

  async fetch(symbol: string, fromDate: string, toDate: string): Promise<SourceFetchResult> {
    const parsed = parseEcosSymbol(symbol);
    const configuredKey = (configService.get('BOK_API_KEY', '') || process.env.BOK_API_KEY || '').trim();
    const apiKey = configuredKey || 'sample';
    const isSample = !configuredKey;

    const startPeriod = formatEcosPeriod(fromDate, parsed.cycle);
    const endPeriod = formatEcosPeriod(toDate, parsed.cycle);
    const pageSize = isSample ? 10 : 1000;
    const maxPages = isSample ? 20 : 10;

    const collected: SourceObservation[] = [];
    let startIdx = 1;
    let totalCount = Number.POSITIVE_INFINITY;

    for (let page = 0; page < maxPages && startIdx <= totalCount; page += 1) {
      const endIdx = startIdx + pageSize - 1;
      const itemPath = parsed.itemCode2
        ? `${encodeURIComponent(parsed.itemCode1)}/${encodeURIComponent(parsed.itemCode2)}`
        : encodeURIComponent(parsed.itemCode1);
      const url =
        `https://ecos.bok.or.kr/api/StatisticSearch/${encodeURIComponent(apiKey)}/json/kr` +
        `/${startIdx}/${endIdx}/${encodeURIComponent(parsed.statCode)}/${parsed.cycle}` +
        `/${startPeriod}/${endPeriod}/${itemPath}`;

      let res: Response | null = null;
      let lastErr: Error | null = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          res = await fetch(url, {
            headers: { 'User-Agent': 'VoyagerssMacroSync/1.0', Accept: 'application/json' },
            signal: AbortSignal.timeout(15000),
          });
          if (res.status === 429 || res.status >= 500) {
            lastErr = new Error(`ECOS HTTP ${res.status} for ${symbol}`);
            if (attempt < 2) {
              await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
              continue;
            }
            throw lastErr;
          }
          break;
        } catch (err) {
          lastErr = err instanceof Error ? err : new Error(String(err));
          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
            continue;
          }
          throw lastErr;
        }
      }

      if (!res || !res.ok) {
        throw lastErr ?? new Error(`ECOS HTTP ${res?.status ?? 'UNKNOWN'} for ${symbol}`);
      }

      const payload = (await res.json()) as EcosResponse;
      if (payload.RESULT?.CODE) {
        // INFO-200 means no data for that period (not a fatal transport error)
        if (payload.RESULT.CODE === 'INFO-200') {
          break;
        }
        throw new Error(`ECOS error ${payload.RESULT.CODE}: ${payload.RESULT.MESSAGE ?? 'Unknown error'}`);
      }

      const search = payload.StatisticSearch;
      const rows = search?.row ?? [];
      if (typeof search?.list_total_count === 'number') {
        totalCount = search.list_total_count;
      }
      if (rows.length === 0) break;

      collected.push(...parseEcosRows(rows, parsed.cycle));
      if (rows.length < pageSize) break;
      startIdx += pageSize;

      if (isSample && startIdx <= totalCount) {
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
    }

    const dedup = new Map<string, SourceObservation>();
    for (const obs of collected) {
      dedup.set(obs.obsDate, obs);
    }
    const observations = [...dedup.values()].sort((a, b) => a.obsDate.localeCompare(b.obsDate));

    return {
      observations,
      usedFallback: isSample,
      message: isSample
        ? `ECOS (${parsed.statCode}/${parsed.itemCode1}): ${observations.length}건 수집 (BOK_API_KEY 미설정 — sample 키 페이지네이션 사용)`
        : `ECOS (${parsed.statCode}/${parsed.itemCode1}): ${observations.length}건 수집`,
    };
  }
}
