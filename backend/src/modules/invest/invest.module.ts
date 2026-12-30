import { Module } from '@nestjs/common';
import { InvestController } from './invest.controller';
import { InvestIndicatorService } from './services/invest-indicator.service';
import { InvestSyncService } from './services/invest-sync.service';
import { InvestDashboardService } from './services/invest-dashboard.service';
import { YahooChartSource } from './sources/yahoo-chart.source';
import { FredCsvSource } from './sources/fred-csv.source';
import { FredApiSource } from './sources/fred-api.source';
import { EcosSource } from './sources/ecos.source';
import { SourceRegistryService } from './sources/source-registry.service';

@Module({
  controllers: [InvestController],
  providers: [
    YahooChartSource,
    FredCsvSource,
    FredApiSource,
    EcosSource,
    SourceRegistryService,
    InvestIndicatorService,
    InvestSyncService,
    InvestDashboardService,
  ],
  exports: [InvestIndicatorService, InvestSyncService, InvestDashboardService],
})
export class InvestModule {}
