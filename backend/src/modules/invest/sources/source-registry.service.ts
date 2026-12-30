import { BadRequestException, Injectable } from '@nestjs/common';
import type { IndicatorSourceFetcher } from './indicator-source.interface';
import { YahooChartSource } from './yahoo-chart.source';
import { FredCsvSource } from './fred-csv.source';
import { FredApiSource } from './fred-api.source';
import { EcosSource } from './ecos.source';

@Injectable()
export class SourceRegistryService {
  private readonly fetchers: Map<string, IndicatorSourceFetcher>;

  constructor(
    yahoo: YahooChartSource,
    fredCsv: FredCsvSource,
    fredApi: FredApiSource,
    ecos: EcosSource,
  ) {
    this.fetchers = new Map<string, IndicatorSourceFetcher>([
      [yahoo.sourceType, yahoo],
      [fredCsv.sourceType, fredCsv],
      [fredApi.sourceType, fredApi],
      [ecos.sourceType, ecos],
    ]);
  }

  getFetcher(sourceType: string): IndicatorSourceFetcher | null {
    if (sourceType === 'MANUAL') return null;
    const fetcher = this.fetchers.get(sourceType);
    if (!fetcher) {
      throw new BadRequestException(`Unsupported sourceType: ${sourceType}`);
    }
    return fetcher;
  }
}
