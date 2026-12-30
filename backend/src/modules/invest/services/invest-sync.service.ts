import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InvestPrismaService } from '../../../prisma/invest-prisma.service';
import { configService } from '../../../config/config-service';
import { SourceRegistryService } from '../sources/source-registry.service';
import { shiftIsoDateDays } from './percentile.service';

export interface SyncRunOptions {
  fromDate?: string;
  toDate?: string;
  triggerType?: 'SCHEDULED' | 'MANUAL' | 'BACKFILL';
}

export interface SyncIndicatorResult {
  indicatorId: number;
  code: string;
  name: string;
  status: 'SUCCESS' | 'SKIPPED' | 'FAILED';
  fetchedCount: number;
  upsertedCount: number;
  message: string;
  error?: string;
}

function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseUtcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

@Injectable()
export class InvestSyncService {
  private readonly logger = new Logger(InvestSyncService.name);
  private readonly activeIndicatorLocks = new Set<number>();

  constructor(
    private readonly prisma: InvestPrismaService,
    private readonly sources: SourceRegistryService,
  ) {}

  async syncAll(options: SyncRunOptions = {}) {
    const indicators = await this.prisma.investIndicator.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    const results: SyncIndicatorResult[] = [];
    for (let i = 0; i < indicators.length; i += 1) {
      const ind = indicators[i];
      const res = await this.syncOne(ind.id, options);
      results.push(res);
      // Gentle pacing between external source calls to avoid Yahoo/ECOS rate limits
      if (i + 1 < indicators.length && ind.sourceType !== 'MANUAL') {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }

    const succeeded = results.filter((r) => r.status === 'SUCCESS').length;
    const failed = results.filter((r) => r.status === 'FAILED').length;
    const skipped = results.filter((r) => r.status === 'SKIPPED').length;

    return {
      total: results.length,
      succeeded,
      failed,
      skipped,
      results,
    };
  }

  async syncOne(indicatorId: number, options: SyncRunOptions = {}): Promise<SyncIndicatorResult> {
    const ind = await this.prisma.investIndicator.findUnique({ where: { id: indicatorId } });
    if (!ind) {
      throw new NotFoundException(`Indicator ${indicatorId} not found`);
    }

    if (ind.sourceType === 'MANUAL') {
      return {
        indicatorId: ind.id,
        code: ind.code,
        name: ind.name,
        status: 'SKIPPED',
        fetchedCount: 0,
        upsertedCount: 0,
        message: '수동 관리 지표(MANUAL)는 자동 동기화를 건너뜁니다.',
      };
    }

    if (this.activeIndicatorLocks.has(ind.id)) {
      return {
        indicatorId: ind.id,
        code: ind.code,
        name: ind.name,
        status: 'SKIPPED',
        fetchedCount: 0,
        upsertedCount: 0,
        message: '이미 동기화가 진행 중입니다.',
      };
    }

    this.activeIndicatorLocks.add(ind.id);
    const toDate = options.toDate || todayUtcIso();
    const existingCount = await this.prisma.investIndicatorValue.count({
      where: { indicatorId: ind.id },
    });

    const lookbackDays = Number(configService.get('INVEST_SYNC_LOOKBACK_DAYS', '45')) || 45;
    // Initial sync with empty history fetches 5 years automatically so charts work immediately!
    const defaultFromDate =
      existingCount === 0
        ? shiftIsoDateDays(toDate, -365 * 5)
        : shiftIsoDateDays(toDate, ind.frequency === 'MONTHLY' ? -180 : -lookbackDays);
    const fromDate = options.fromDate || defaultFromDate;
    const triggerType =
      options.triggerType ?? (options.fromDate || existingCount === 0 ? 'BACKFILL' : 'MANUAL');

    const logRow = await this.prisma.investSyncLog.create({
      data: {
        indicatorId: ind.id,
        triggerType,
        status: 'RUNNING',
        startDate: parseUtcDate(fromDate),
        endDate: parseUtcDate(toDate),
        message: `Fetching ${ind.sourceType}:${ind.sourceSymbol} (${fromDate}..${toDate})`,
      },
    });

    await this.prisma.investIndicator.update({
      where: { id: ind.id },
      data: { lastSyncStatus: 'RUNNING', lastSyncError: null },
    });

    try {
      const fetcher = this.sources.getFetcher(ind.sourceType);
      if (!fetcher) {
        throw new Error(`No fetcher registered for sourceType=${ind.sourceType}`);
      }

      const fetchResult = await fetcher.fetch(ind.sourceSymbol, fromDate, toDate);
      const observations = fetchResult.observations;

      // Preserve manually overridden dates during automatic sync unless explicitly edited via manual API
      const manualDates = new Set(
        (
          await this.prisma.investIndicatorValue.findMany({
            where: {
              indicatorId: ind.id,
              isManual: true,
              obsDate: { gte: parseUtcDate(fromDate), lte: parseUtcDate(toDate) },
            },
            select: { obsDate: true },
          })
        ).map((r) => r.obsDate.toISOString().slice(0, 10)),
      );

      let upserted = 0;
      const BATCH_SIZE = 100;
      const toPersist = observations.filter((obs) => !manualDates.has(obs.obsDate));

      for (let i = 0; i < toPersist.length; i += BATCH_SIZE) {
        const chunk = toPersist.slice(i, i + BATCH_SIZE);
        await this.prisma.$transaction(
          chunk.map((obs) =>
            this.prisma.investIndicatorValue.upsert({
              where: {
                indicatorId_obsDate: {
                  indicatorId: ind.id,
                  obsDate: parseUtcDate(obs.obsDate),
                },
              },
              create: {
                indicatorId: ind.id,
                obsDate: parseUtcDate(obs.obsDate),
                value: obs.value,
                sourceRawDate: obs.sourceRawDate ?? obs.obsDate,
                isManual: false,
              },
              update: {
                value: obs.value,
                sourceRawDate: obs.sourceRawDate ?? obs.obsDate,
              },
            }),
          ),
        );
        upserted += chunk.length;
      }

      const finishedAt = new Date();
      const summaryMsg =
        fetchResult.message || `${observations.length}건 조회 / ${upserted}건 저장 (${fromDate}~${toDate})`;

      await this.prisma.investSyncLog.update({
        where: { id: logRow.id },
        data: {
          status: 'SUCCESS',
          fetchedCount: observations.length,
          upsertedCount: upserted,
          message: summaryMsg.slice(0, 500),
          finishedAt,
        },
      });

      await this.prisma.investIndicator.update({
        where: { id: ind.id },
        data: {
          lastSyncedAt: finishedAt,
          lastSyncStatus: 'SUCCESS',
          lastSyncCount: upserted,
          lastSyncError: null,
        },
      });

      return {
        indicatorId: ind.id,
        code: ind.code,
        name: ind.name,
        status: 'SUCCESS',
        fetchedCount: observations.length,
        upsertedCount: upserted,
        message: summaryMsg,
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`[InvestSync] Failed ${ind.code} (${ind.sourceType}:${ind.sourceSymbol}): ${errorMsg}`);

      const finishedAt = new Date();
      await this.prisma.investSyncLog.update({
        where: { id: logRow.id },
        data: {
          status: 'FAILED',
          errorDetail: errorMsg,
          message: `동기화 실패: ${errorMsg}`.slice(0, 500),
          finishedAt,
        },
      });

      await this.prisma.investIndicator.update({
        where: { id: ind.id },
        data: {
          lastSyncedAt: finishedAt,
          lastSyncStatus: 'FAILED',
          lastSyncError: errorMsg,
        },
      });

      return {
        indicatorId: ind.id,
        code: ind.code,
        name: ind.name,
        status: 'FAILED',
        fetchedCount: 0,
        upsertedCount: 0,
        message: errorMsg,
        error: errorMsg,
      };
    } finally {
      this.activeIndicatorLocks.delete(ind.id);
    }
  }

  async listSyncLogs(options: { indicatorId?: number; limit?: number } = {}) {
    const take = Math.min(Math.max(Number(options.limit) || 50, 1), 200);
    const rows = await this.prisma.investSyncLog.findMany({
      where: options.indicatorId ? { indicatorId: options.indicatorId } : undefined,
      include: {
        indicator: { select: { code: true, name: true } },
      },
      orderBy: { startedAt: 'desc' },
      take,
    });

    return rows.map((row) => ({
      id: row.id.toString(),
      indicatorId: row.indicatorId,
      indicatorCode: row.indicator?.code ?? null,
      indicatorName: row.indicator?.name ?? null,
      triggerType: row.triggerType,
      status: row.status,
      startDate: row.startDate ? row.startDate.toISOString().slice(0, 10) : null,
      endDate: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
      fetchedCount: row.fetchedCount,
      upsertedCount: row.upsertedCount,
      message: row.message,
      errorDetail: row.errorDetail,
      startedAt: row.startedAt.toISOString(),
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    }));
  }
}
