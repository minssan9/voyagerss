import { describe, it, expect } from 'vitest'
import type { SettlementRow } from '@/modules/workschd/api/api-settlement'
import {
  buildProofText,
  formatHoursLabel,
  previewDailyOvertimePay,
  roundOvertimeMinutes,
  sumPersonTotals,
} from './settlement-text'

function row(
  partial: Partial<SettlementRow> & Pick<SettlementRow, 'taskEmployeeId' | 'accountId' | 'name'>,
): SettlementRow {
  return {
    isLeader: false,
    teamId: 1,
    teamName: '인천 지원 1팀',
    taskId: 100,
    taskTitle: '2호실 안내',
    shopName: '국제성모병원 장례식장',
    startDateTime: '2025-12-27T11:00:00',
    endDateTime: '2025-12-27T21:00:00',
    joinedAt: '2025-12-27T11:00:00',
    leftAt: '2025-12-27T21:00:00',
    minutes: 600,
    overtimeMinutes: 0,
    billableOvertimeMinutes: 0,
    dailyRate: 150000,
    overtimeHourlyRate: 20000,
    overtimeRoundingMode: 'FLOOR_30',
    baseAmount: 150000,
    overtimeAmount: 0,
    hourlyRate: 20000,
    amount: 150000,
    canEditTime: false,
    ...partial,
  }
}

describe('formatHoursLabel', () => {
  it('formats hour labels', () => {
    expect(formatHoursLabel(600)).toBe('10시간')
    expect(formatHoursLabel(630)).toBe('10시간 30분')
    expect(formatHoursLabel(45)).toBe('45분')
    expect(formatHoursLabel(0)).toBe('0시간')
  })
})

describe('roundOvertimeMinutes and previewDailyOvertimePay', () => {
  it('applies FLOOR_30 and CEIL_30 on positive overtime minutes', () => {
    expect(roundOvertimeMinutes(0, 'FLOOR_30')).toBe(0)
    expect(roundOvertimeMinutes(0, 'CEIL_30')).toBe(0)
    expect(roundOvertimeMinutes(45, 'FLOOR_30')).toBe(30)
    expect(roundOvertimeMinutes(45, 'CEIL_30')).toBe(60)
  })

  it('previews daily + overtime pay independent of check-in time', () => {
    const res = previewDailyOvertimePay({
      joinedAt: '2025-12-27T13:00:00',
      leftAt: '2025-12-27T21:45:00',
      endDateTime: '2025-12-27T21:00:00',
      dailyRate: 150000,
      overtimeHourlyRate: 20000,
      overtimeRoundingMode: 'CEIL_30',
    })
    expect(res).toEqual({
      minutes: 525,
      overtimeMinutes: 45,
      billableOvertimeMinutes: 60,
      baseAmount: 150000,
      overtimeAmount: 20000,
      amount: 170000,
    })
  })
})

describe('sumPersonTotals', () => {
  it('excludes missing time and sums base + overtime pay', () => {
    const totals = sumPersonTotals([
      row({
        taskEmployeeId: 1,
        accountId: 1,
        name: 'A',
        minutes: 645,
        overtimeMinutes: 45,
        billableOvertimeMinutes: 30,
        baseAmount: 150000,
        overtimeAmount: 10000,
        amount: 160000,
      }),
      row({
        taskEmployeeId: 2,
        accountId: 1,
        name: 'A',
        joinedAt: null,
        leftAt: null,
        minutes: null,
        overtimeMinutes: null,
        billableOvertimeMinutes: null,
        dailyRate: null,
        baseAmount: null,
        overtimeAmount: null,
        amount: null,
      }),
    ])
    expect(totals.completedShiftCount).toBe(1)
    expect(totals.totalMinutes).toBe(645)
    expect(totals.totalOvertimeMinutes).toBe(45)
    expect(totals.totalBillableOvertimeMinutes).toBe(30)
    expect(totals.totalBaseAmount).toBe(150000)
    expect(totals.totalOvertimeAmount).toBe(10000)
    expect(totals.totalAmount).toBe(160000)
    expect(totals.missingTimeCount).toBe(1)
  })

  it('has no amount when every time is missing', () => {
    const totals = sumPersonTotals([
      row({
        taskEmployeeId: 4,
        accountId: 3,
        name: 'C',
        leftAt: null,
        minutes: null,
        overtimeMinutes: null,
        billableOvertimeMinutes: null,
        baseAmount: null,
        overtimeAmount: null,
        amount: null,
      }),
    ])
    expect(totals.totalAmount).toBeNull()
  })

  it('returns null amount when dailyRate missing on counted rows', () => {
    const totals = sumPersonTotals([
      row({
        taskEmployeeId: 3,
        accountId: 2,
        name: 'B',
        dailyRate: null,
        baseAmount: null,
        overtimeAmount: null,
        amount: null,
      }),
    ])
    expect(totals.hasMissingRate).toBe(true)
    expect(totals.totalAmount).toBeNull()
  })
})

describe('buildProofText', () => {
  it('renders daily pay and overtime breakdown cleanly', () => {
    const rows: SettlementRow[] = [
      row({
        taskEmployeeId: 10,
        accountId: 101,
        name: '김수정',
        isLeader: true,
        leftAt: '2025-12-27T21:45:00',
        minutes: 645,
        overtimeMinutes: 45,
        billableOvertimeMinutes: 30,
        baseAmount: 150000,
        overtimeAmount: 10000,
        amount: 160000,
      }),
      row({
        taskEmployeeId: 11,
        accountId: 102,
        name: '한윤숙',
      }),
      row({
        taskEmployeeId: 12,
        accountId: 103,
        name: '김영덕',
        joinedAt: null,
        leftAt: null,
        minutes: null,
        overtimeMinutes: null,
        billableOvertimeMinutes: null,
        dailyRate: null,
        baseAmount: null,
        overtimeAmount: null,
        amount: null,
      }),
    ]

    const text = buildProofText('2025-12-21', '2025-12-27', '인천 지원 1팀', rows)
    const expected = `[주간 정산] 12/21 ~ 12/27 인천 지원 1팀

12/27 국제성모병원 장례식장 / 2호실 안내
팀장 김수정 11:00~21:45 10시간 45분 (연장 45분→적용 30분)
한윤숙 11:00~21:00 10시간
김영덕 미입력

합계
김수정 10시간 45분 (연장 30분) [일당 150,000원 + 연장 10,000원] 160,000원
한윤숙 10시간 150,000원
김영덕 0시간 (미입력 1건 제외)`

    expect(text).toBe(expected)
  })
})
