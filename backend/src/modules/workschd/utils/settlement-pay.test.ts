import {
  calculateDailyOvertimePay,
  computeOvertimeMinutes,
  roundOvertimeMinutes,
} from './settlement-pay';

describe('settlement-pay', () => {
  const scheduledEnd = new Date('2026-01-05T18:00:00+09:00');

  it('pays the exact same daily rate regardless of early, on-time, or late check-in when checking out on time', () => {
    const leftAt = new Date('2026-01-05T18:00:00+09:00');
    const early = calculateDailyOvertimePay({
      joinedAt: new Date('2026-01-05T07:30:00+09:00'),
      leftAt,
      scheduledEndAt: scheduledEnd,
      dailyRate: 150000,
      overtimeHourlyRate: 20000,
      overtimeRoundingMode: 'FLOOR_30',
    });
    const onTime = calculateDailyOvertimePay({
      joinedAt: new Date('2026-01-05T09:00:00+09:00'),
      leftAt,
      scheduledEndAt: scheduledEnd,
      dailyRate: 150000,
      overtimeHourlyRate: 20000,
      overtimeRoundingMode: 'FLOOR_30',
    });
    const late = calculateDailyOvertimePay({
      joinedAt: new Date('2026-01-05T11:30:00+09:00'),
      leftAt,
      scheduledEndAt: scheduledEnd,
      dailyRate: 150000,
      overtimeHourlyRate: 20000,
      overtimeRoundingMode: 'FLOOR_30',
    });

    for (const res of [early, onTime, late]) {
      expect(res.overtimeMinutes).toBe(0);
      expect(res.billableOvertimeMinutes).toBe(0);
      expect(res.baseAmount).toBe(150000);
      expect(res.overtimeAmount).toBe(0);
      expect(res.amount).toBe(150000);
    }
    expect(early.minutes).toBe(630);
    expect(onTime.minutes).toBe(540);
    expect(late.minutes).toBe(390);
  });

  it('produces zero overtime when checking out before or at scheduled end', () => {
    expect(computeOvertimeMinutes(new Date('2026-01-05T17:30:00+09:00'), scheduledEnd)).toBe(0);
    expect(computeOvertimeMinutes(new Date('2026-01-05T18:00:00+09:00'), scheduledEnd)).toBe(0);
    expect(computeOvertimeMinutes(new Date('2026-01-05T18:00:30+09:00'), scheduledEnd)).toBe(0);
  });

  it.each([
    [0, 'FLOOR_30', 0],
    [0, 'CEIL_30', 0],
    [1, 'FLOOR_30', 0],
    [1, 'CEIL_30', 30],
    [29, 'FLOOR_30', 0],
    [29, 'CEIL_30', 30],
    [30, 'FLOOR_30', 30],
    [30, 'CEIL_30', 30],
    [31, 'FLOOR_30', 30],
    [31, 'CEIL_30', 60],
    [59, 'FLOOR_30', 30],
    [59, 'CEIL_30', 60],
    [60, 'FLOOR_30', 60],
    [60, 'CEIL_30', 60],
    [105, 'FLOOR_30', 90],
    [105, 'CEIL_30', 120],
  ] as const)('rounds %i overtime minutes with %s to %i minutes', (mins, mode, expected) => {
    expect(roundOvertimeMinutes(mins, mode)).toBe(expected);
  });

  it('computes daily pay plus FLOOR_30 and CEIL_30 overtime pay with rounding to nearest won', () => {
    const joinedAt = new Date('2026-01-05T11:00:00+09:00');
    const leftAt = new Date('2026-01-05T19:45:00+09:00'); // 105m past 18:00

    const floorRes = calculateDailyOvertimePay({
      joinedAt,
      leftAt,
      scheduledEndAt: scheduledEnd,
      dailyRate: 150000,
      overtimeHourlyRate: 15001,
      overtimeRoundingMode: 'FLOOR_30',
    });
    // 90m / 60 * 15001 = 22501.5 -> 22502
    expect(floorRes).toEqual({
      minutes: 525,
      overtimeMinutes: 105,
      billableOvertimeMinutes: 90,
      baseAmount: 150000,
      overtimeAmount: 22502,
      amount: 172502,
    });

    const ceilRes = calculateDailyOvertimePay({
      joinedAt,
      leftAt,
      scheduledEndAt: scheduledEnd,
      dailyRate: 150000,
      overtimeHourlyRate: 15001,
      overtimeRoundingMode: 'CEIL_30',
    });
    // 120m / 60 * 15001 = 30002
    expect(ceilRes).toEqual({
      minutes: 525,
      overtimeMinutes: 105,
      billableOvertimeMinutes: 120,
      baseAmount: 150000,
      overtimeAmount: 30002,
      amount: 180002,
    });
  });

  it('returns null settlement amounts when check-in or check-out is missing', () => {
    const checkInOnly = calculateDailyOvertimePay({
      joinedAt: new Date('2026-01-05T09:00:00+09:00'),
      leftAt: null,
      scheduledEndAt: scheduledEnd,
      dailyRate: 150000,
      overtimeHourlyRate: 20000,
      overtimeRoundingMode: 'FLOOR_30',
    });
    expect(checkInOnly).toEqual({
      minutes: null,
      overtimeMinutes: null,
      billableOvertimeMinutes: null,
      baseAmount: null,
      overtimeAmount: null,
      amount: null,
    });
  });

  it('returns null amounts when dailyRate is missing', () => {
    const res = calculateDailyOvertimePay({
      joinedAt: new Date('2026-01-05T09:00:00+09:00'),
      leftAt: new Date('2026-01-05T19:00:00+09:00'),
      scheduledEndAt: scheduledEnd,
      dailyRate: null,
      overtimeHourlyRate: 20000,
      overtimeRoundingMode: 'FLOOR_30',
    });
    expect(res.minutes).toBe(600);
    expect(res.overtimeMinutes).toBe(60);
    expect(res.billableOvertimeMinutes).toBe(60);
    expect(res.baseAmount).toBeNull();
    expect(res.overtimeAmount).toBeNull();
    expect(res.amount).toBeNull();
  });
});
