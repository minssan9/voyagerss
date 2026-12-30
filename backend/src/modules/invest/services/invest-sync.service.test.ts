import { InvestSyncService, resolveBackfillFromDate } from './invest-sync.service';

describe('InvestSyncService', () => {
  const createMocks = () => {
    const prisma: any = {
      investIndicator: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      investIndicatorValue: {
        count: jest.fn(),
        findMany: jest.fn(),
        upsert: jest.fn((args) => args),
      },
      investSyncLog: {
        create: jest.fn(async () => ({ id: BigInt(10) })),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(async (ops: any[]) => ops),
    };
    const fetcher = {
      sourceType: 'YAHOO',
      fetch: jest.fn(),
    };
    const sources: any = {
      getFetcher: jest.fn(() => fetcher),
    };
    return { prisma, fetcher, sources, service: new InvestSyncService(prisma, sources) };
  };

  it('upserts fetched observations while preserving manually overridden dates', async () => {
    const { prisma, fetcher, service } = createMocks();
    prisma.investIndicator.findUnique.mockResolvedValue({
      id: 1,
      code: 'GOLD',
      name: '금',
      sourceType: 'YAHOO',
      sourceSymbol: 'GC=F',
      frequency: 'DAILY',
    });
    prisma.investIndicatorValue.count.mockResolvedValue(5);
    prisma.investIndicatorValue.findMany.mockResolvedValue([
      { obsDate: new Date('2026-12-01T00:00:00.000Z') },
    ]);
    fetcher.fetch.mockResolvedValue({
      observations: [
        { obsDate: '2026-12-01', value: 3500, sourceRawDate: '1' },
        { obsDate: '2026-12-02', value: 3520, sourceRawDate: '2' },
      ],
      message: 'Yahoo Chart v8 (GC=F): 2 observations',
    });

    const result = await service.syncOne(1, { fromDate: '2026-12-01', toDate: '2026-12-02' });

    expect(result.status).toBe('SUCCESS');
    expect(result.fetchedCount).toBe(2);
    expect(result.upsertedCount).toBe(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.investSyncLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'SUCCESS', fetchedCount: 2, upsertedCount: 1 }),
      }),
    );
  });

  it('records FAILED status and error message when source fetch throws', async () => {
    const { prisma, fetcher, service } = createMocks();
    prisma.investIndicator.findUnique.mockResolvedValue({
      id: 2,
      code: 'KR_M2',
      name: '한국 통화량',
      sourceType: 'ECOS',
      sourceSymbol: '161Y005:M:BBHS00',
      frequency: 'MONTHLY',
    });
    prisma.investIndicatorValue.count.mockResolvedValue(0);
    fetcher.fetch.mockRejectedValue(new Error('ECOS HTTP 503'));

    const result = await service.syncOne(2);

    expect(result.status).toBe('FAILED');
    expect(result.error).toContain('ECOS HTTP 503');
    expect(prisma.investIndicator.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ lastSyncStatus: 'FAILED', lastSyncError: 'ECOS HTTP 503' }),
      }),
    );
  });

  it('skips MANUAL indicators without error', async () => {
    const { prisma, sources, service } = createMocks();
    prisma.investIndicator.findUnique.mockResolvedValue({
      id: 9,
      code: 'CUSTOM_1',
      name: '수동 지표',
      sourceType: 'MANUAL',
      sourceSymbol: '',
      frequency: 'DAILY',
    });

    const result = await service.syncOne(9);

    expect(result.status).toBe('SKIPPED');
    expect(sources.getFetcher).not.toHaveBeenCalled();
  });

  it('adds 90-day warm-up for monthly indicators and 14-day warm-up for daily indicators on 1Y backfill', () => {
    expect(resolveBackfillFromDate('2026-12-30', 'DAILY', 365)).toBe('2025-12-16');
    expect(resolveBackfillFromDate('2026-12-30', 'MONTHLY', 365)).toBe('2025-10-01');
  });

  it('syncMissingInitialBackfill only backfills empty active non-MANUAL indicators with 1Y window', async () => {
    const { prisma, fetcher, service } = createMocks();
    prisma.investIndicator.findMany.mockResolvedValue([
      { id: 1, code: 'GOLD', name: '금', sourceType: 'YAHOO', sourceSymbol: 'GC=F', frequency: 'DAILY', _count: { values: 100 } },
      { id: 4, code: 'KR_M2', name: '한국 통화량', sourceType: 'ECOS', sourceSymbol: '161Y005:M:BBHS00', frequency: 'MONTHLY', _count: { values: 0 } },
    ]);
    prisma.investIndicator.findUnique.mockResolvedValue({
      id: 4,
      code: 'KR_M2',
      name: '한국 통화량',
      sourceType: 'ECOS',
      sourceSymbol: '161Y005:M:BBHS00',
      frequency: 'MONTHLY',
    });
    prisma.investIndicatorValue.count.mockResolvedValue(0);
    prisma.investIndicatorValue.findMany.mockResolvedValue([]);
    fetcher.fetch.mockResolvedValue({
      observations: [{ obsDate: '2026-10-01', value: 4288337.8, sourceRawDate: '202610' }],
      message: 'ECOS ok',
    });

    const summary = await service.syncMissingInitialBackfill(365);

    expect(summary.total).toBe(1);
    expect(summary.succeeded).toBe(1);
    expect(fetcher.fetch).toHaveBeenCalledTimes(1);
  });
});
