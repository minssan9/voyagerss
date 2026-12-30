import { Injectable } from '@nestjs/common';
import type { IndicatorSourceFetcher } from './indicator-source.interface';
import type { SourceFetchResult, SourceObservation } from '../invest.types';

export function parseFredCsv(csvText: string): SourceObservation[] {
  const lines = csvText.split(/\r?\n/);
  const rows: SourceObservation[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i]?.trim();
    if (!line) continue;
    const comma = line.indexOf(',');
    if (comma === -1) continue;

    const rawDate = line.slice(0, comma).trim();
    const rawVal = line.slice(comma + 1).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) continue;
    if (!rawVal || rawVal === '.') continue;

    const numeric = Number(rawVal);
    if (!Number.isFinite(numeric)) continue;

    rows.push({
      obsDate: rawDate,
      value: numeric,
      sourceRawDate: rawDate,
    });
  }

  return rows.sort((a, b) => a.obsDate.localeCompare(b.obsDate));
}

@Injectable()
export class FredCsvSource implements IndicatorSourceFetcher {
  readonly sourceType = 'FRED_CSV' as const;

  async fetch(symbol: string, fromDate: string, toDate: string): Promise<SourceFetchResult> {
    const url =
      `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(symbol)}` +
      `&cosd=${encodeURIComponent(fromDate)}&coed=${encodeURIComponent(toDate)}`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'VoyagerssMacroSync/1.0',
        Accept: 'text/csv,text/plain,*/*',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new Error(`FRED CSV HTTP ${res.status} for ${symbol}`);
    }

    const csvText = await res.text();
    const observations = parseFredCsv(csvText).filter(
      (row) => row.obsDate >= fromDate && row.obsDate <= toDate,
    );

    return {
      observations,
      message: `FRED public CSV (${symbol}): ${observations.length} observations`,
    };
  }
}
