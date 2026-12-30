import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../workschd/guards/jwt-auth.guard';
import { InvestIndicatorService } from './services/invest-indicator.service';
import { InvestSyncService } from './services/invest-sync.service';
import { InvestDashboardService } from './services/invest-dashboard.service';
import {
  CreateIndicatorDto,
  TriggerSyncDto,
  UpdateIndicatorDto,
  UpsertIndicatorValueDto,
} from './dto/invest.dto';
import type { PercentileBasis } from './invest.types';

const ok = <T>(data: T, message = 'OK') => ({
  result: 'SUCCESS' as const,
  message,
  data,
});

@Controller('invest')
export class InvestController {
  constructor(
    private readonly indicators: InvestIndicatorService,
    private readonly sync: InvestSyncService,
    private readonly dashboard: InvestDashboardService,
  ) {}

  @Get('overview')
  async overview() {
    return ok(await this.dashboard.getOverview());
  }

  @Get('dashboard/series')
  async dashboardSeries(
    @Query('range') range?: string,
    @Query('codes') codes?: string,
    @Query('category') category?: string,
    @Query('basis') basis?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const codeList = codes
      ? codes
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
      : undefined;
    const normalizedBasis: PercentileBasis =
      basis?.toUpperCase() === 'ALL' ? 'ALL' : 'WINDOW';

    return ok(
      await this.dashboard.getDailyPercentileSeries({
        range,
        codes: codeList,
        category,
        basis: normalizedBasis,
        from,
        to,
      }),
    );
  }

  @Get('indicators')
  async listIndicators(@Query('activeOnly') activeOnly?: string) {
    return ok(await this.indicators.listIndicators(activeOnly !== 'true'));
  }

  @Get('indicators/:id')
  async getIndicator(@Param('id', ParseIntPipe) id: number) {
    return ok(await this.indicators.getIndicator(id));
  }

  @Post('indicators')
  @UseGuards(JwtAuthGuard)
  async createIndicator(@Body() dto: CreateIndicatorDto) {
    return ok(await this.indicators.createIndicator(dto), 'Indicator created');
  }

  @Put('indicators/:id')
  @UseGuards(JwtAuthGuard)
  async updateIndicator(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIndicatorDto,
  ) {
    return ok(await this.indicators.updateIndicator(id, dto), 'Indicator updated');
  }

  @Delete('indicators/:id')
  @UseGuards(JwtAuthGuard)
  async deleteIndicator(@Param('id', ParseIntPipe) id: number) {
    await this.indicators.deleteIndicator(id);
    return ok(null, 'Indicator deleted');
  }

  @Get('indicators/:id/values')
  async listValues(
    @Param('id', ParseIntPipe) id: number,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) {
    return ok(
      await this.indicators.listValues(id, {
        from,
        to,
        limit: limit ? Number(limit) : undefined,
      }),
    );
  }

  @Post('indicators/:id/values')
  @UseGuards(JwtAuthGuard)
  async upsertValue(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpsertIndicatorValueDto,
  ) {
    return ok(await this.indicators.upsertManualValue(id, dto), 'Observation saved');
  }

  @Delete('indicators/:id/values/:valueId')
  @UseGuards(JwtAuthGuard)
  async deleteValue(
    @Param('id', ParseIntPipe) id: number,
    @Param('valueId') valueId: string,
  ) {
    await this.indicators.deleteValue(id, valueId);
    return ok(null, 'Observation deleted');
  }

  @Post('sync')
  @UseGuards(JwtAuthGuard)
  async syncAll(@Body() dto: TriggerSyncDto) {
    return ok(
      await this.sync.syncAll({
        fromDate: dto?.fromDate,
        toDate: dto?.toDate,
        days: dto?.days,
        triggerType: dto?.fromDate || dto?.days ? 'BACKFILL' : 'MANUAL',
      }),
      'Macro indicator sync finished',
    );
  }

  @Post('indicators/:id/sync')
  @UseGuards(JwtAuthGuard)
  async syncOne(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TriggerSyncDto,
  ) {
    return ok(
      await this.sync.syncOne(id, {
        fromDate: dto?.fromDate,
        toDate: dto?.toDate,
        days: dto?.days,
        triggerType: dto?.fromDate || dto?.days ? 'BACKFILL' : 'MANUAL',
      }),
      'Indicator sync finished',
    );
  }

  @Get('sync/logs')
  async syncLogs(
    @Query('indicatorId') indicatorId?: string,
    @Query('limit') limit?: string,
  ) {
    return ok(
      await this.sync.listSyncLogs({
        indicatorId: indicatorId ? Number(indicatorId) : undefined,
        limit: limit ? Number(limit) : undefined,
      }),
    );
  }
}
