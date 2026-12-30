import { Injectable } from '@nestjs/common';
import { InvestPrismaService } from '../../../prisma/invest-prisma.service';
import type {
  IndicatorSummaryDto,
  MacroDashboardSeriesDto,
  PercentileBasis,
} from '../invest.types';
import {
  buildDailyPercentileSeries,
  computeEmpiricalPercentile,
  resolveRangeStartDate,
  shiftIsoDateDays,
  type RawObservationPoint,
} from './percentile.service';

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

@Injectable()
export class InvestDashboardService {
  constructor(private readonly prisma: InvestPrismaService) {}

  async getOverview(): Promise<{
    totalIndicators: number;
    activeIndicators: number;
    lastSyncedAt: string | null;
    indicators: IndicatorSummaryDto[];
  }> {
    const indicators = await this.prisma.investIndicator.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    const totalIndicators = await this.prisma.investIndicator.count();
    const ids = indicators.map((i) => i.id);

    const allValues = ids.length
      ? await this.prisma.investIndicatorValue.findMany({
          where: { indicatorId: { in: ids } },
          orderBy: { obsDate: 'asc' },
          select: { indicatorId: true, obsDate: true, value: true },
        })
      : [];

    const byIndicator = new Map<number, RawObservationPoint[]>();
    for (const row of allValues) {
      const list = byIndicator.get(row.indicatorId) ?? [];
      list.push({ obsDate: toIsoDate(row.obsDate), value: Number(row.value) });
      byIndicator.set(row.indicatorId, list);
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const oneYearAgoIso = resolveRangeStartDate('1Y', todayIso)!;

    let latestSyncedTs = 0;
    const summaries: IndicatorSummaryDto[] = indicators.map((ind) => {
      if (ind.lastSyncedAt && ind.lastSyncedAt.getTime() > latestSyncedTs) {
        latestSyncedTs = ind.lastSyncedAt.getTime();
      }
      const obs = byIndicator.get(ind.id) ?? [];
      const latest = obs.length > 0 ? obs[obs.length - 1] : null;
      const previous = obs.length > 1 ? obs[obs.length - 2] : null;

      const changeValue =
        latest && previous ? Math.round((latest.value - previous.value) * 1_000_000) / 1_000_000 : null;
      const changePct =
        latest && previous && previous.value !== 0
          ? Math.round(((latest.value - previous.value) / Math.abs(previous.value)) * 10000) / 100
          : null;

      const valuesAll = obs.map((o) => o.value);
      const values1Y = obs.filter((o) => o.obsDate >= oneYearAgoIso).map((o) => o.value);

      return {
        id: ind.id,
        code: ind.code,
        name: ind.name,
        nameEn: ind.nameEn,
        category: ind.category,
        sourceType: ind.sourceType,
        sourceSymbol: ind.sourceSymbol,
        frequency: ind.frequency,
        unit: ind.unit,
        color: ind.color,
        description: ind.description,
        sortOrder: ind.sortOrder,
        isActive: ind.isActive,
        lastSyncedAt: ind.lastSyncedAt ? ind.lastSyncedAt.toISOString() : null,
        lastSyncStatus: ind.lastSyncStatus,
        lastSyncCount: ind.lastSyncCount,
        lastSyncError: ind.lastSyncError,
        observationCount: obs.length,
        latestDate: latest?.obsDate ?? null,
        latestValue: latest?.value ?? null,
        previousDate: previous?.obsDate ?? null,
        previousValue: previous?.value ?? null,
        changeValue,
        changePct,
        percentile1Y: latest ? computeEmpiricalPercentile(latest.value, values1Y) : null,
        percentileAll: latest ? computeEmpiricalPercentile(latest.value, valuesAll) : null,
      };
    });

    return {
      totalIndicators,
      activeIndicators: indicators.length,
      lastSyncedAt: latestSyncedTs > 0 ? new Date(latestSyncedTs).toISOString() : null,
      indicators: summaries,
    };
  }

  async getDailyPercentileSeries(query: {
    range?: string;
    codes?: string[];
    category?: string;
    basis?: PercentileBasis;
    from?: string;
    to?: string;
  }): Promise<MacroDashboardSeriesDto> {
    const range = (query.range || '1Y').toUpperCase();
    const basis: PercentileBasis = query.basis === 'ALL' ? 'ALL' : 'WINDOW';
    const endDate = query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)
      ? query.to
      : new Date().toISOString().slice(0, 10);

    const startDate =
      query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from)
        ? query.from
        : resolveRangeStartDate(range, endDate);

    const where: any = { isActive: true };
    if (query.category && query.category !== 'ALL') {
      where.category = query.category;
    }
    if (query.codes && query.codes.length > 0) {
      where.code = { in: query.codes.map((c) => c.trim().toUpperCase()).filter(Boolean) };
    }

    const indicators = await this.prisma.investIndicator.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    const ids = indicators.map((i) => i.id);
    if (ids.length === 0) {
      return buildDailyPercentileSeries({
        indicators: [],
        observationsByIndicatorId: new Map(),
        range,
        basis,
        startDate,
        endDate,
      });
    }

    // When basis === 'ALL', fetch full history; otherwise fetch with 90-day warm-up buffer
    // prior to startDate so forward-fill for monthly M2 & holiday gaps starts cleanly on day 1.
    const fetchSince =
      basis === 'ALL' || !startDate
        ? undefined
        : new Date(`${shiftIsoDateDays(startDate, -90)}T00:00:00.000Z`);

    const rows = await this.prisma.investIndicatorValue.findMany({
      where: {
        indicatorId: { in: ids },
        obsDate: {
          ...(fetchSince ? { gte: fetchSince } : {}),
          lte: new Date(`${endDate}T00:00:00.000Z`),
        },
      },
      orderBy: { obsDate: 'asc' },
      select: { indicatorId: true, obsDate: true, value: true },
    });

    const obsMap = new Map<number, RawObservationPoint[]>();
    for (const row of rows) {
      const list = obsMap.get(row.indicatorId) ?? [];
      list.push({ obsDate: toIsoDate(row.obsDate), value: Number(row.value) });
      obsMap.set(row.indicatorId, list);
    }

    return buildDailyPercentileSeries({
      indicators,
      observationsByIndicatorId: obsMap,
      range,
      basis,
      startDate,
      endDate,
    });
  }
}
