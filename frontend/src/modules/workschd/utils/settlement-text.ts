import type { SettlementRow } from '@/modules/workschd/api/api-settlement'

export function formatHoursLabel(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0시간'
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  if (mins === 0) return `${hours}시간`
  if (hours === 0) return `${mins}분`
  return `${hours}시간 ${mins}분`
}

export function isSettlementTimeMissing(row: SettlementRow): boolean {
  return !row.joinedAt || !row.leftAt
}

export interface PersonSettlementTotal {
  accountId: number
  name: string
  isLeader: boolean
  totalMinutes: number
  totalAmount: number | null
  missingTimeCount: number
  hasMissingRate: boolean
}

export function sumPersonTotals(rows: SettlementRow[]): PersonSettlementTotal {
  let totalMinutes = 0
  let totalAmount = 0
  let missingTimeCount = 0
  let hasMissingRate = false
  let countedRows = 0

  for (const row of rows) {
    if (isSettlementTimeMissing(row)) {
      missingTimeCount++
      continue
    }
    const mins = row.minutes ?? 0
    totalMinutes += mins
    countedRows++
    if (row.hourlyRate == null || row.amount == null) {
      hasMissingRate = true
    } else {
      totalAmount += row.amount
    }
  }

  return {
    accountId: rows[0]?.accountId ?? 0,
    name: rows[0]?.name ?? '',
    isLeader: rows[0]?.isLeader ?? false,
    totalMinutes,
    totalAmount: hasMissingRate || countedRows === 0 ? null : totalAmount,
    missingTimeCount,
    hasMissingRate,
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function formatSlashDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${pad2(d.getDate())}`
}

function formatHm(iso: string): string {
  const d = new Date(iso)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

function formatProofTimeRange(row: SettlementRow): string {
  if (!row.joinedAt || !row.leftAt) return ''
  const start = formatHm(row.joinedAt)
  const end = formatHm(row.leftAt)
  const startDay = formatSlashDate(row.joinedAt)
  const endDay = formatSlashDate(row.leftAt)
  if (startDay !== endDay) {
    return `${start}~${end} (${endDay})`
  }
  return `${start}~${end}`
}

function formatAmountWon(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`
}

function sortRowsLeaderFirst(rows: SettlementRow[]): SettlementRow[] {
  return [...rows].sort((a, b) => {
    if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1
    return a.accountId - b.accountId
  })
}

function sortTotalsLeaderFirst(people: PersonSettlementTotal[]): PersonSettlementTotal[] {
  return [...people].sort((a, b) => {
    if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1
    return a.accountId - b.accountId
  })
}

export function buildProofText(
  weekStart: string,
  weekEnd: string,
  teamName: string,
  rows: SettlementRow[],
): string {
  const startLabel = formatSlashDate(weekStart)
  const endLabel = formatSlashDate(weekEnd)
  const lines: string[] = [`[주간 정산] ${startLabel} ~ ${endLabel} ${teamName}`, '']

  const byTask = new Map<number, SettlementRow[]>()
  for (const row of rows) {
    const list = byTask.get(row.taskId) ?? []
    list.push(row)
    byTask.set(row.taskId, list)
  }

  const taskGroups = [...byTask.values()].sort(
    (a, b) => new Date(a[0].startDateTime).getTime() - new Date(b[0].startDateTime).getTime(),
  )

  for (const taskRows of taskGroups) {
    const sample = taskRows[0]
    const dateLabel = formatSlashDate(sample.startDateTime)
    lines.push(`${dateLabel} ${sample.shopName} / ${sample.taskTitle}`)
    const ordered = sortRowsLeaderFirst(taskRows)
    for (const row of ordered) {
      const prefix = row.isLeader ? `팀장 ${row.name}` : row.name
      if (isSettlementTimeMissing(row)) {
        lines.push(`${prefix} 미입력`)
      } else {
        const mins = row.minutes ?? 0
        lines.push(`${prefix} ${formatProofTimeRange(row)} ${formatHoursLabel(mins)}`)
      }
    }
    lines.push('')
  }

  lines.push('합계')
  const byPerson = new Map<number, SettlementRow[]>()
  for (const row of rows) {
    const list = byPerson.get(row.accountId) ?? []
    list.push(row)
    byPerson.set(row.accountId, list)
  }

  const peopleTotals = sortTotalsLeaderFirst(
    [...byPerson.values()].map((personRows) => sumPersonTotals(personRows)),
  )

  for (const person of peopleTotals) {
    let line = `${person.name} ${formatHoursLabel(person.totalMinutes)}`
    if (person.totalAmount != null) line += ` ${formatAmountWon(person.totalAmount)}`
    if (person.missingTimeCount > 0) line += ` (미입력 ${person.missingTimeCount}건 제외)`
    lines.push(line)
  }

  return lines.join('\n').trimEnd()
}
