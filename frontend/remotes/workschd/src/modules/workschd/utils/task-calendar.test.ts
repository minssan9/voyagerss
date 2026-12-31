import { describe, expect, it } from 'vitest'
import {
  daysOfCurrentMonth,
  daysOfCurrentWeek,
  tasksOnDay,
} from '@/modules/workschd/utils/task-calendar'

describe('task-calendar', () => {
  const ref = new Date('2026-06-17T12:00:00')

  it('returns seven week days starting Monday', () => {
    const days = daysOfCurrentWeek(ref)
    expect(days).toHaveLength(7)
    expect(days[0].dateKey).toBe('2026-06-15')
    expect(days[6].dateKey).toBe('2026-06-21')
  })

  it('returns all days in the month', () => {
    const days = daysOfCurrentMonth(ref)
    expect(days[0].dateKey).toBe('2026-06-01')
    expect(days[days.length - 1].dateKey).toBe('2026-06-30')
  })

  it('tasksOnDay includes multi-day overlaps', () => {
    const tasks = [
      {
        id: 1,
        startDateTime: '2026-06-16T08:00:00',
        endDateTime: '2026-06-18T08:00:00',
      },
    ]
    const wed = new Date('2026-06-17T00:00:00')
    expect(tasksOnDay(tasks, wed)).toHaveLength(1)
    expect(tasksOnDay(tasks, new Date('2026-06-19T00:00:00'))).toHaveLength(0)
  })
})