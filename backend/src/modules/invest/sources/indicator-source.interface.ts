import type { InvestSourceType, SourceFetchResult } from '../invest.types';

export interface IndicatorSourceFetcher {
  readonly sourceType: InvestSourceType;
  fetch(symbol: string, fromDate: string, toDate: string): Promise<SourceFetchResult>;
}
