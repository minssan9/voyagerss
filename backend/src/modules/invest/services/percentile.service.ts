import type {
  DailySeriesPointDto,
  IndicatorSeriesDto,
  InvestRange,
  MacroDashboardSeriesDto,
  PercentileBasis,
} from '../invest.types';

export interface RawObservationPoint {
  obsDate: string; // YYYY-MM-DD
  value: number;
}

export interface IndicatorMetaForSeries {
  id: number;
  code: string;
  name: string;
  nameEn: string | null;
  category: string;
  frequency: string;
  unit: string;
  color: string;
}

/**
 * Empirical mid-rank percentile scaled cleanly to [0, 100]:
 * - Unique minimum -> 0
 * - Unique maximum -> 100
 * - Single observation or all identical -> 50
 */
export function computeEmpiricalPercentile(value: number, referenceValues: readonly number[]): number | null {
  const valid = referenceValues.filter((v) => Number.isFinite(v));
  const n = valid.length;
  if (n === 0 || !Number.isFinite(value)) return null;
  if (n === 1) return 50;

  let below = 0;
  let equal = 0;
  for (const v of valid) {
    if (v < value) below += 1;
    else if (v === value) equal += 1;
  }

  // If the value is outside the reference distribution (equal === 0),
  // place it proportionally against n rather than dividing by (n - 1) > 100.
  const rank = equal > 0 ? (below + 0.5 * (equal - 1)) / (n - 1) : below / n;
  const clamped = Math.max(0, Math.min(1, rank));
  return Math.round(clamped * 10000) / 100;
}

export function resolveRangeStartDate(range: string, endDateIso: string): string | null {
  const end = new Date(`${endDateIso}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) return null;

  const upper = range.toUpperCase() as InvestRange;
  const start = new Date(end.getTime());
  switch (upper) {
    case '3M':
      start.setUTCMonth(start.getUTCMonth() - 3);
      return start.toISOString().slice(0, 10);
    case '6M':
      start.setUTCMonth(start.getUTCMonth() - 6);
      return start.toISOString().slice(0, 10);
    case '1Y':
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      return start.toISOString().slice(0, 10);
    case '3Y':
      start.setUTCFullYear(start.getUTCFullYear() - 3);
      return start.toISOString().slice(0, 10);
    case '5Y':
      start.setUTCFullYear(start.getUTCFullYear() - 5);
      return start.toISOString().slice(0, 10);
    case 'ALL':
      return null;
    default:
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      return start.toISOString().slice(0, 10);
  }
}

export function shiftIsoDateDays(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Forward-fills each indicator onto a unified sorted daily date axis (LOCF)
 * and computes empirical percentile ranks (0..100) per indicator.
 *
 * - Daily market indicators supply the trading-day calendar; if only weekly/monthly
 *   indicators are selected, their own observation dates form the axis.
 * - Monthly indicators (e.g. KR M2, US M2) and market holiday gaps carry forward
 *   their latest observation with `obsDate <= date` (`isCarriedForward = true`).
 * - Reference distribution for percentile rank uses each indicator's actual stored
 *   observations (not forward-filled duplicates) so unequal month lengths do not
 *   distort monthly series rankings.
 */
export function buildDailyPercentileSeries(input: {
  indicators: readonly IndicatorMetaForSeries[];
  observationsByIndicatorId: ReadonlyMap<number, readonly RawObservationPoint[]>;
  range: string;
  basis: PercentileBasis;
  startDate: string | null;
  endDate: string;
}): MacroDashboardSeriesDto {
  const { indicators, observationsByIndicatorId, range, basis, startDate, endDate } = input;

  // 1. Build unified date axis inside [startDate, endDate]
  const dailyDateSet = new Set<string>();
  const allDateSet = new Set<string>();

  for (const ind of indicators) {
    const obsList = observationsByIndicatorId.get(ind.id) ?? [];
    for (const obs of obsList) {
      if (obs.obsDate > endDate) continue;
      if (startDate && obs.obsDate < startDate) continue;
      allDateSet.add(obs.obsDate);
      if (ind.frequency === 'DAILY') {
        dailyDateSet.add(obs.obsDate);
      }
    }
  }

  const dates = [...(dailyDateSet.size > 0 ? dailyDateSet : allDateSet)].sort();

  // 2. Build forward-filled series & percentiles for each indicator
  const series: IndicatorSeriesDto[] = indicators.map((ind) => {
    const sortedObs = [...(observationsByIndicatorId.get(ind.id) ?? [])]
      .filter((o) => Number.isFinite(o.value) && o.obsDate <= endDate)
      .sort((a, b) => a.obsDate.localeCompare(b.obsDate));

    // Reference distribution: actual observations in window (or full history when basis=ALL)
    let refValues: number[];
    if (basis === 'ALL' || !startDate) {
      refValues = sortedObs.map((o) => o.value);
    } else {
      const inWindow = sortedObs.filter((o) => o.obsDate >= startDate && o.obsDate <= endDate);
      if (inWindow.length >= 2) {
        refValues = inWindow.map((o) => o.value);
      } else {
        // Include latest prior carry-forward observation if monthly indicator has <2 observations inside short window
        const prior = [...sortedObs].reverse().find((o) => o.obsDate < startDate);
        refValues = prior ? [prior.value, ...inWindow.map((o) => o.value)] : inWindow.map((o) => o.value);
      }
    }

    const points: DailySeriesPointDto[] = [];
    let cursor = -1;

    for (const date of dates) {
      while (cursor + 1 < sortedObs.length && sortedObs[cursor + 1].obsDate <= date) {
        cursor += 1;
      }
      if (cursor < 0) {
        points.push({
          date,
          percentile: null,
          rawValue: null,
          observedDate: null,
          isCarriedForward: false,
        });
      } else {
        const obs = sortedObs[cursor];
        points.push({
          date,
          percentile: computeEmpiricalPercentile(obs.value, refValues),
          rawValue: obs.value,
          observedDate: obs.obsDate,
          isCarriedForward: obs.obsDate < date,
        });
      }
    }

    const latestObs = sortedObs.length > 0 ? sortedObs[sortedObs.length - 1] : null;
    const latestPoint = [...points].reverse().find((p) => p.rawValue !== null) ?? null;
    const minValue = refValues.length > 0 ? Math.min(...refValues) : null;
    const maxValue = refValues.length > 0 ? Math.max(...refValues) : null;

    return {
      id: ind.id,
      code: ind.code,
      name: ind.name,
      nameEn: ind.nameEn,
      category: ind.category,
      frequency: ind.frequency,
      unit: ind.unit,
      color: ind.color,
      latestValue: latestObs ? latestObs.value : null,
      latestDate: latestObs ? latestObs.obsDate : null,
      latestPercentile: latestPoint ? latestPoint.percentile : null,
      minValue,
      maxValue,
      points,
    };
  });

  const effectiveStart = dates.length > 0 ? dates[0] : startDate;
  const effectiveEnd = dates.length > 0 ? dates[dates.length - 1] : endDate;

  return {
    range,
    basis,
    startDate: effectiveStart,
    endDate: effectiveEnd,
    dates,
    methodology: {
      alignment: 'FORWARD_FILL',
      percentileFormula: 'EMPIRICAL_MID_RANK',
      basis,
      note:
        basis === 'ALL'
          ? '월간 지표(M2) 및 국가별 휴장일 결측은 직전 관측치 유지(Forward-Fill)로 일별 정렬하고, 각 지표의 전체 보유 관측치 대비 백분위(0~100%)를 산출합니다.'
          : '월간 지표(M2) 및 국가별 휴장일 결측은 직전 관측치 유지(Forward-Fill)로 일별 정렬하고, 선택 기간 내 각 지표의 실제 관측치 대비 백분위(0~100%)를 산출합니다.',
    },
    series,
  };
}
