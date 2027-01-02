import { date } from 'quasar'
import type { Task } from '@/types/workschd/task'

export type ShiftPresetKey = 'day' | 'night' | 'morning' | 'afternoon'

export function rangesOverlap(
  aStart?: string | Date | null,
  aEnd?: string | Date | null,
  bStart?: string | Date | null,
  bEnd?: string | Date | null,
): boolean {
  if (!aStart || !aEnd || !bStart || !bEnd) return false
  const s1 = new Date(aStart).getTime()
  const e1 = new Date(aEnd).getTime()
  const s2 = new Date(bStart).getTime()
  const e2 = new Date(bEnd).getTime()
  if ([s1, e1, s2, e2].some((v) => Number.isNaN(v))) return false
  if (e1 <= s1 || e2 <= s2) return false
  return s1 < e2 && s2 < e1
}

export function findSameShopConflicts(
  candidate: {
    id?: number | null
    shopId?: number | null
    startDateTime?: string
    endDateTime?: string
    status?: string
  },
  existingTasks: Task[],
): Task[] {
  if (!candidate.shopId || !candidate.startDateTime || !candidate.endDateTime) return []
  if (candidate.status === 'CANCELLED') return []

  return existingTasks.filter((other) => {
    if (!other || other.status === 'CANCELLED') return false
    if (candidate.id && other.id === candidate.id) return false
    if (Number(other.shopId) !== Number(candidate.shopId)) return false
    return rangesOverlap(
      candidate.startDateTime,
      candidate.endDateTime,
      other.startDateTime,
      other.endDateTime,
    )
  })
}

export function findWorkerScheduleConflicts(
  candidate: { id?: number | null; startDateTime?: string; endDateTime?: string },
  activeTasks: Array<{ id?: number | null; title?: string; startDateTime?: string; endDateTime?: string; status?: string }>,
): Array<{ id?: number | null; title?: string; startDateTime?: string; endDateTime?: string }> {
  if (!candidate.startDateTime || !candidate.endDateTime) return []
  return activeTasks.filter((other) => {
    if (!other || other.status === 'CANCELLED') return false
    if (candidate.id && other.id === candidate.id) return false
    return rangesOverlap(
      candidate.startDateTime,
      candidate.endDateTime,
      other.startDateTime,
      other.endDateTime,
    )
  })
}

export function buildShiftPresetRange(
  currentStart: string | undefined,
  preset: ShiftPresetKey,
): { startDateTime: string; endDateTime: string } {
  const parsed = currentStart ? new Date(currentStart) : new Date()
  const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed
  const ymd = date.formatDate(base, 'YYYY-MM-DD')

  if (preset === 'morning') {
    return { startDateTime: `${ymd}T09:00`, endDateTime: `${ymd}T13:00` }
  }
  if (preset === 'afternoon') {
    return { startDateTime: `${ymd}T13:00`, endDateTime: `${ymd}T18:00` }
  }
  if (preset === 'night') {
    const nextDay = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1)
    const nextYmd = date.formatDate(nextDay, 'YYYY-MM-DD')
    return { startDateTime: `${ymd}T18:00`, endDateTime: `${nextYmd}T09:00` }
  }
  return { startDateTime: `${ymd}T09:00`, endDateTime: `${ymd}T18:00` }
}

function normalizeRoomToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/(호실|빈소|호|실)$/u, '')
}

export function matchesRoomNumber(funeralRoomNumber: string | undefined | null, label: string): boolean {
  const rawRoom = String(funeralRoomNumber ?? '').trim()
  const rawLabel = String(label ?? '').trim()
  if (!rawRoom || !rawLabel) return false
  if (rawRoom === rawLabel) return true
  const normRoom = normalizeRoomToken(rawRoom)
  const normLabel = normalizeRoomToken(rawLabel)
  if (!normRoom || !normLabel) return false
  return normRoom === normLabel
}
