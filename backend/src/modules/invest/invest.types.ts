export const INVEST_CATEGORIES = ['COMMODITY', 'MONEY_SUPPLY', 'EQUITY_INDEX', 'CUSTOM'] as const;
export type InvestCategory = (typeof INVEST_CATEGORIES)[number];

export const INVEST_SOURCE_TYPES = ['YAHOO', 'FRED_CSV', 'FRED_API', 'ECOS', 'MANUAL'] as const;
export type InvestSourceType = (typeof INVEST_SOURCE_TYPES)[number];

export const INVEST_FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY'] as const;
export type InvestFrequency = (typeof INVEST_FREQUENCIES)[number];

export const INVEST_RANGES = ['3M', '6M', '1Y', '3Y', '5Y', 'ALL'] as const;
export type InvestRange = (typeof INVEST_RANGES)[number];

export const PERCENTILE_BASES = ['WINDOW', 'ALL'] as const;
export type PercentileBasis = (typeof PERCENTILE_BASES)[number];

export interface SourceObservation {
  /** Normalized observation date in YYYY-MM-DD (UTC/calendar date). */
  obsDate: string;
  value: number;
  /** Original date/period label returned by source (e.g. 202610 for ECOS monthly). */
  sourceRawDate?: string;
}

export interface SourceFetchResult {
  observations: SourceObservation[];
  message?: string;
  usedFallback?: boolean;
}

export interface IndicatorSummaryDto {
  id: number;
  code: string;
  name: string;
  nameEn: string | null;
  category: string;
  sourceType: string;
  sourceSymbol: string;
  frequency: string;
  unit: string;
  color: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
  lastSyncCount: number;
  lastSyncError: string | null;
  observationCount: number;
  latestDate: string | null;
  latestValue: number | null;
  previousDate: string | null;
  previousValue: number | null;
  changeValue: number | null;
  changePct: number | null;
  percentile1Y: number | null;
  percentileAll: number | null;
}

export interface DailySeriesPointDto {
  date: string;
  percentile: number | null;
  rawValue: number | null;
  observedDate: string | null;
  isCarriedForward: boolean;
}

export interface IndicatorSeriesDto {
  id: number;
  code: string;
  name: string;
  nameEn: string | null;
  category: string;
  frequency: string;
  unit: string;
  color: string;
  latestValue: number | null;
  latestDate: string | null;
  latestPercentile: number | null;
  minValue: number | null;
  maxValue: number | null;
  points: DailySeriesPointDto[];
}

export interface MacroDashboardSeriesDto {
  range: string;
  basis: PercentileBasis;
  startDate: string | null;
  endDate: string | null;
  dates: string[];
  methodology: {
    alignment: 'FORWARD_FILL';
    percentileFormula: 'EMPIRICAL_MID_RANK';
    basis: PercentileBasis;
    note: string;
  };
  series: IndicatorSeriesDto[];
}
