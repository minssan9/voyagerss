import { describe, it, expect } from 'vitest'
import type { SettlementRow } from '@/modules/workschd/api/api-settlement'
import {
  buildProofText,
  formatHoursLabel,
  sumPersonTotals,
} from './settlement-text'

function row(partial: Partial<SettlementRow> & Pick<SettlementRow, 'taskEmployeeId' | 'accountId' | 'name'>): SettlementRow {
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
    hourlyRate: 12000,
    amount: 120000,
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

describe('sumPersonTotals', () => {
  it('excludes missing time and flags missing rate', () => {
    const totals = sumPersonTotals([
      row({ taskEmployeeId: 1, accountId: 1, name: 'A', minutes: 600, amount: 1000, hourlyRate: 10 }),
      row({
        taskEmployeeId: 2,
        accountId: 1,
        name: 'A',
        joinedAt: null,
        leftAt: null,
        minutes: null,
        amount: null,
        hourlyRate: null,
      }),
    ])
    expect(totals.totalMinutes).toBe(600)
    expect(totals.missingTimeCount).toBe(1)
    expect(totals.totalAmount).toBe(1000)
  })

  it('has no amount when every time is missing', () => {
    const totals = sumPersonTotals([row({ taskEmployeeId: 4, accountId: 3, name: 'C', leftAt: null, minutes: null })])
    expect(totals.totalAmount).toBeNull()
  })

  it('returns null amount when rate missing on counted rows', () => {
    const totals = sumPersonTotals([
      row({
        taskEmployeeId: 3,
        accountId: 2,
        name: 'B',
        hourlyRate: null,
        amount: null,
      }),
    ])
    expect(totals.hasMissingRate).toBe(true)
    expect(totals.totalAmount).toBeNull()
  })
})

describe('buildProofText', () => {
  it('matches the reference proof layout', () => {
    const rows: SettlementRow[] = [
      row({
        taskEmployeeId: 10,
        accountId: 101,
        name: '김수정',
        isLeader: true,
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
        amount: null,
        hourlyRate: null,
      }),
    ]

    const text = buildProofText('2025-12-21', '2025-12-27', '인천 지원 1팀', rows)
    const expected = `[주간 정산] 12/21 ~ 12/27 인천 지원 1팀

12/27 국제성모병원 장례식장 / 2호실 안내
팀장 김수정 11:00~21:00 10시간
한윤숙 11:00~21:00 10시간
김영덕 미입력

합계
김수정 10시간 120,000원
한윤숙 10시간 120,000원
김영덕 0시간 (미입력 1건 제외)`

    expect(text).toBe(expected)
  })
})
