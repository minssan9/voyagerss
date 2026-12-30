import {
  buildDailyPercentileSeries,
  computeEmpiricalPercentile,
  resolveRangeStartDate,
} from './percentile.service';

describe('computeEmpiricalPercentile', () => {
  it('returns 0 for unique minimum, 100 for unique maximum, and 50 for median', () => {
    const ref = [10, 20, 30, 40, 50];
    expect(computeEmpiricalPercentile(10, ref)).toBe(0);
    expect(computeEmpiricalPercentile(30, ref)).toBe(50);
    expect(computeEmpiricalPercentile(50, ref)).toBe(100);
    expect(computeEmpiricalPercentile(20, ref)).toBe(25);
    expect(computeEmpiricalPercentile(40, ref)).toBe(75);
  });

  it('handles ties symmetrically and returns 50 for constant or single-element distributions', () => {
    expect(computeEmpiricalPercentile(100, [100])).toBe(50);
    expect(computeEmpiricalPercentile(100, [100, 100, 100])).toBe(50);
    expect(computeEmpiricalPercentile(20, [10, 20, 20, 30])).toBe(50);
  });

  it('returns null when reference is empty', () => {
    expect(computeEmpiricalPercentile(10, [])).toBeNull();
  });
});

describe('resolveRangeStartDate', () => {
  it('resolves preset timeframes cleanly', () => {
    expect(resolveRangeStartDate('3M', '2026-06-15')).toBe('2026-03-15');
    expect(resolveRangeStartDate('6M', '2026-06-15')).toBe('2025-12-15');
    expect(resolveRangeStartDate('1Y', '2026-06-15')).toBe('2025-06-15');
    expect(resolveRangeStartDate('3Y', '2026-06-15')).toBe('2023-06-15');
    expect(resolveRangeStartDate('5Y', '2026-06-15')).toBe('2021-06-15');
    expect(resolveRangeStartDate('ALL', '2026-06-15')).toBeNull();
  });
});

describe('buildDailyPercentileSeries', () => {
  const indicators = [
    {
      id: 1,
      code: 'GOLD',
      name: '금',
      nameEn: 'Gold',
      category: 'COMMODITY',
      frequency: 'DAILY',
      unit: 'USD/oz',
      color: '#F59E0B',
    },
    {
      id: 2,
      code: 'US_M2',
      name: '미국 통화량',
      nameEn: 'US M2',
      category: 'MONEY_SUPPLY',
      frequency: 'MONTHLY',
      unit: 'USD Bn',
      color: '#2563EB',
    },
  ];

  it('forward-fills monthly M2 and holiday gaps onto the unified daily axis and computes 0-100 percentiles', () => {
    const obsMap = new Map([
      [
        1,
        [
          { obsDate: '2026-01-02', value: 2000 },
          { obsDate: '2026-01-05', value: 2100 },
          { obsDate: '2026-02-02', value: 2200 },
        ],
      ],
      [
        2,
        [
          { obsDate: '2026-01-01', value: 21000 },
          { obsDate: '2026-02-01', value: 22000 },
        ],
      ],
    ]);

    const result = buildDailyPercentileSeries({
      indicators,
      observationsByIndicatorId: obsMap,
      range: '3M',
      basis: 'WINDOW',
      startDate: '2026-01-02',
      endDate: '2026-02-05',
    });

    expect(result.dates).toEqual(['2026-01-02', '2026-01-05', '2026-02-02']);

    const gold = result.series.find((s) => s.code === 'GOLD')!;
    expect(gold.points.map((p) => p.percentile)).toEqual([0, 50, 100]);
    expect(gold.points.every((p) => p.isCarriedForward === false)).toBe(true);

    const m2 = result.series.find((s) => s.code === 'US_M2')!;
    // Both 2026-01-02 and 2026-01-05 forward-fill from 2026-01-01 (21000 -> 0%)
    // 2026-02-02 forward-fills from 2026-02-01 (22000 -> 100%)
    expect(m2.points.map((p) => p.rawValue)).toEqual([21000, 21000, 22000]);
    expect(m2.points.map((p) => p.observedDate)).toEqual(['2026-01-01', '2026-01-01', '2026-02-01']);
    expect(m2.points.map((p) => p.isCarriedForward)).toEqual([true, true, true]);
    expect(m2.points.map((p) => p.percentile)).toEqual([0, 0, 100]);
  });

  it('respects ALL basis against full history vs WINDOW basis', () => {
    const obsMap = new Map([
      [
        1,
        [
          { obsDate: '2024-01-02', value: 1000 },
          { obsDate: '2025-01-02', value: 1500 },
          { obsDate: '2026-01-02', value: 2000 },
          { obsDate: '2026-01-05', value: 2500 },
        ],
      ],
    ]);

    const allBasis = buildDailyPercentileSeries({
      indicators: [indicators[0]],
      observationsByIndicatorId: obsMap,
      range: '3M',
      basis: 'ALL',
      startDate: '2026-01-01',
      endDate: '2026-01-10',
    });

    const goldAll = allBasis.series[0];
    // Against [1000, 1500, 2000, 2500]: 2000 -> 66.67, 2500 -> 100
    expect(goldAll.points[0].percentile).toBe(66.67);
    expect(goldAll.points[1].percentile).toBe(100);
  });
});
