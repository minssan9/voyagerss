export type OvertimeRoundingMode = 'FLOOR_30' | 'CEIL_30';

export const DEFAULT_OVERTIME_ROUNDING_MODE: OvertimeRoundingMode = 'FLOOR_30';

export function isOvertimeRoundingMode(value: unknown): value is OvertimeRoundingMode {
  return value === 'FLOOR_30' || value === 'CEIL_30';
}

export function normalizeOvertimeRoundingMode(value: unknown): OvertimeRoundingMode {
  return isOvertimeRoundingMode(value) ? value : DEFAULT_OVERTIME_ROUNDING_MODE;
}

export function computeOvertimeMinutes(leftAt: Date, scheduledEndAt: Date): number {
  const diffMs = leftAt.getTime() - scheduledEndAt.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / 60_000);
}

export function roundOvertimeMinutes(
  overtimeMinutes: number,
  mode: OvertimeRoundingMode = DEFAULT_OVERTIME_ROUNDING_MODE,
): number {
  if (overtimeMinutes <= 0) return 0;
  if (mode === 'CEIL_30') {
    return Math.ceil(overtimeMinutes / 30) * 30;
  }
  return Math.floor(overtimeMinutes / 30) * 30;
}

export interface DailyOvertimePayInput {
  joinedAt: Date | null;
  leftAt: Date | null;
  scheduledEndAt: Date;
  dailyRate: number | null;
  overtimeHourlyRate: number | null;
  overtimeRoundingMode: OvertimeRoundingMode;
}

export interface DailyOvertimePayResult {
  minutes: number | null;
  overtimeMinutes: number | null;
  billableOvertimeMinutes: number | null;
  baseAmount: number | null;
  overtimeAmount: number | null;
  amount: number | null;
}

export function calculateDailyOvertimePay(input: DailyOvertimePayInput): DailyOvertimePayResult {
  const { joinedAt, leftAt, scheduledEndAt, dailyRate, overtimeHourlyRate, overtimeRoundingMode } = input;

  if (!joinedAt || !leftAt) {
    return {
      minutes: null,
      overtimeMinutes: null,
      billableOvertimeMinutes: null,
      baseAmount: null,
      overtimeAmount: null,
      amount: null,
    };
  }

  const minutes = Math.max(0, Math.floor((leftAt.getTime() - joinedAt.getTime()) / 60_000));
  const overtimeMinutes = computeOvertimeMinutes(leftAt, scheduledEndAt);
  const billableOvertimeMinutes = roundOvertimeMinutes(overtimeMinutes, overtimeRoundingMode);

  if (dailyRate == null) {
    return {
      minutes,
      overtimeMinutes,
      billableOvertimeMinutes,
      baseAmount: null,
      overtimeAmount: null,
      amount: null,
    };
  }

  const baseAmount = dailyRate;

  if (billableOvertimeMinutes === 0) {
    return {
      minutes,
      overtimeMinutes,
      billableOvertimeMinutes,
      baseAmount,
      overtimeAmount: 0,
      amount: baseAmount,
    };
  }

  if (overtimeHourlyRate == null) {
    return {
      minutes,
      overtimeMinutes,
      billableOvertimeMinutes,
      baseAmount,
      overtimeAmount: null,
      amount: null,
    };
  }

  const overtimeAmount = Math.round((billableOvertimeMinutes / 60) * overtimeHourlyRate);

  return {
    minutes,
    overtimeMinutes,
    billableOvertimeMinutes,
    baseAmount,
    overtimeAmount,
    amount: baseAmount + overtimeAmount,
  };
}
