import { Injectable } from '@nestjs/common';
import type { IndicatorSourceFetcher } from './indicator-source.interface';
import type { SourceFetchResult, SourceObservation } from '../invest.types';

const YAHOO_HOSTS = [
  'https://query1.finance.yahoo.com',
  'https://query2.finance.yahoo.com',
] as const;

const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0',
};

interface YahooChartPayload {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      indicators?: {
        quote?: Array<{ close?: Array<number | null> }>;
        adjclose?: Array<{ adjclose?: Array<number | null> }>;
      };
    }>;
    error?: { code?: string; description?: string } | null;
  };
}

export function parseYahooChartResponse(payload: YahooChartPayload): SourceObservation[] {
  const error = payload?.chart?.error;
  if (error) {
    throw new Error(`Yahoo Chart API error: ${error.code ?? 'UNKNOWN'} ${error.description ?? ''}`.trim());
  }
  const result = payload?.chart?.result?.[0];
  if (!result || !Array.isArray(result.timestamp)) {
    return [];
  }

  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const adjCloses = result.indicators?.adjclose?.[0]?.adjclose ?? [];
  const byDate = new Map<string, SourceObservation>();

  for (let i = 0; i < result.timestamp.length; i += 1) {
    const ts = result.timestamp[i];
    if (typeof ts !== 'number' || !Number.isFinite(ts)) continue;
    // Prefer raw close (matches index/futures spot quote), fallback to adjclose
    const rawVal = closes[i] ?? adjCloses[i];
    if (typeof rawVal !== 'number' || !Number.isFinite(rawVal)) continue;

    const obsDate = new Date(ts * 1000).toISOString().slice(0, 10);
    byDate.set(obsDate, {
      obsDate,
      value: Number(rawVal.toFixed(6)),
      sourceRawDate: String(ts),
    });
  }

  return [...byDate.values()].sort((a, b) => a.obsDate.localeCompare(b.obsDate));
}

@Injectable()
export class YahooChartSource implements IndicatorSourceFetcher {
  readonly sourceType = 'YAHOO' as const;

  async fetch(symbol: string, fromDate: string, toDate: string): Promise<SourceFetchResult> {
    const period1 = Math.floor(new Date(`${fromDate}T00:00:00Z`).getTime() / 1000);
    const requestedEnd = Math.floor(new Date(`${toDate}T23:59:59Z`).getTime() / 1000);
    const nowUnix = Math.floor(Date.now() / 1000);
    const period2 = Math.min(requestedEnd, nowUnix);
    const query = `/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${period1}&period2=${period2}&interval=1d`;

    let lastError: Error | null = null;
    const maxAttempts = 4;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const host = YAHOO_HOSTS[attempt % YAHOO_HOSTS.length];
      const url = `${host}${query}`;
      try {
        const res = await fetch(url, {
          headers: DEFAULT_HEADERS,
          signal: AbortSignal.timeout(15000),
        });

        if (res.status === 429 || res.status >= 500) {
          lastError = new Error(`Yahoo Chart HTTP ${res.status} for ${symbol}`);
          if (attempt + 1 < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
            continue;
          }
          throw lastError;
        }

        if (!res.ok) {
          throw new Error(`Yahoo Chart HTTP ${res.status} for ${symbol}`);
        }

        const payload = (await res.json()) as YahooChartPayload;
        const observations = parseYahooChartResponse(payload).filter(
          (row) => row.obsDate >= fromDate && row.obsDate <= toDate,
        );

        return {
          observations,
          message: `Yahoo Chart v8 (${symbol}): ${observations.length} observations`,
        };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt + 1 < maxAttempts && /429|timeout|fetch failed|5\d\d/i.test(lastError.message)) {
          await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
          continue;
        }
        throw lastError;
      }
    }

    throw lastError ?? new Error(`Yahoo Chart fetch failed for ${symbol}`);
  }
}
