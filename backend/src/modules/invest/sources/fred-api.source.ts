import { Injectable } from '@nestjs/common';
import { configService } from '../../../config/config-service';
import type { IndicatorSourceFetcher } from './indicator-source.interface';
import { FredCsvSource } from './fred-csv.source';
import type { SourceFetchResult, SourceObservation } from '../invest.types';

interface FredApiResponse {
  observations?: Array<{ date?: string; value?: string }>;
  error_message?: string;
}

@Injectable()
export class FredApiSource implements IndicatorSourceFetcher {
  readonly sourceType = 'FRED_API' as const;

  constructor(private readonly csvFallback: FredCsvSource) {}

  async fetch(symbol: string, fromDate: string, toDate: string): Promise<SourceFetchResult> {
    const apiKey = (configService.get('FRED_API_KEY', '') || process.env.FRED_API_KEY || '').trim();
    if (!apiKey) {
      const fallback = await this.csvFallback.fetch(symbol, fromDate, toDate);
      return {
        ...fallback,
        usedFallback: true,
        message: `${fallback.message} (FRED_API_KEY 미설정 — 공개 CSV 폴백 사용)`,
      };
    }

    const url =
      `https://api.stlouisfed.org/fred/series/observations?series_id=${encodeURIComponent(symbol)}` +
      `&api_key=${encodeURIComponent(apiKey)}&file_type=json` +
      `&observation_start=${encodeURIComponent(fromDate)}&observation_end=${encodeURIComponent(toDate)}`;

    const res = await fetch(url, {
      headers: { 'User-Agent': 'VoyagerssMacroSync/1.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new Error(`FRED API HTTP ${res.status} for ${symbol}`);
    }

    const payload = (await res.json()) as FredApiResponse;
    if (payload.error_message) {
      throw new Error(`FRED API error: ${payload.error_message}`);
    }

    const observations: SourceObservation[] = [];
    for (const obs of payload.observations ?? []) {
      if (!obs.date || !obs.value || obs.value === '.') continue;
      const numeric = Number(obs.value);
      if (!Number.isFinite(numeric)) continue;
      observations.push({
        obsDate: obs.date,
        value: numeric,
        sourceRawDate: obs.date,
      });
    }

    observations.sort((a, b) => a.obsDate.localeCompare(b.obsDate));
    return {
      observations,
      message: `FRED official API (${symbol}): ${observations.length} observations`,
    };
  }
}
