import { describe, it, expect } from 'vitest'
import {
  rangesOverlap,
  findSameShopConflicts,
  findWorkerScheduleConflicts,
  buildShiftPresetRange,
  matchesRoomNumber,
} from './task-workflow'

describe('task-workflow utils', () => {
  describe('rangesOverlap', () => {
    it('detects overlapping intervals and ignores touching endpoints', () => {
      expect(
        rangesOverlap('2026-12-21T09:00', '2026-12-21T18:00', '2026-12-21T15:00', '2026-12-21T22:00'),
      ).toBe(true)
      expect(
        rangesOverlap('2026-12-21T09:00', '2026-12-21T13:00', '2026-12-21T13:00', '2026-12-21T18:00'),
      ).toBe(false)
      expect(rangesOverlap('invalid', '2026-12-21T13:00', '2026-12-21T09:00', '2026-12-21T18:00')).toBe(false)
    })
  })

  describe('findSameShopConflicts', () => {
    const existing = [
      {
        id: 10,
        title: 'Hall A Morning',
        shopId: 1,
        teamId: 1,
        workerCount: 2,
        status: 'OPEN',
        startDateTime: '2026-12-21T09:00:00',
        endDateTime: '2026-12-21T18:00:00',
      },
      {
        id: 11,
        title: 'Hall A Cancelled',
        shopId: 1,
        teamId: 1,
        workerCount: 2,
        status: 'CANCELLED',
        startDateTime: '2026-12-21T09:00:00',
        endDateTime: '2026-12-21T18:00:00',
      },
      {
        id: 12,
        title: 'Hall B Morning',
        shopId: 2,
        teamId: 1,
        workerCount: 2,
        status: 'OPEN',
        startDateTime: '2026-12-21T09:00:00',
        endDateTime: '2026-12-21T18:00:00',
      },
    ] as any

    it('finds overlapping active tasks in the same shop while ignoring self and cancelled tasks', () => {
      const conflicts = findSameShopConflicts(
        { id: 99, shopId: 1, startDateTime: '2026-12-21T12:00', endDateTime: '2026-12-21T20:00', status: 'OPEN' },
        existing,
      )
      expect(conflicts.map((c) => c.id)).toEqual([10])

      const selfCheck = findSameShopConflicts(
        { id: 10, shopId: 1, startDateTime: '2026-12-21T12:00', endDateTime: '2026-12-21T20:00', status: 'OPEN' },
        existing,
      )
      expect(selfCheck).toHaveLength(0)
    })
  })

  describe('findWorkerScheduleConflicts', () => {
    it('flags overlapping tasks against worker active shifts', () => {
      const active = [
        { id: 1, title: 'My Shift', startDateTime: '2026-12-21T09:00', endDateTime: '2026-12-21T18:00', status: 'OPEN' },
      ]
      const conflicts = findWorkerScheduleConflicts(
        { id: 2, startDateTime: '2026-12-21T14:00', endDateTime: '2026-12-21T20:00' },
        active,
      )
      expect(conflicts).toHaveLength(1)
      expect(conflicts[0].id).toBe(1)
    })
  })

  describe('buildShiftPresetRange', () => {
    it('builds day, morning, afternoon, and cross-midnight night shift ranges', () => {
      expect(buildShiftPresetRange('2026-12-21T10:00', 'day')).toEqual({
        startDateTime: '2026-12-21T09:00',
        endDateTime: '2026-12-21T18:00',
      })
      expect(buildShiftPresetRange('2026-12-21T10:00', 'morning')).toEqual({
        startDateTime: '2026-12-21T09:00',
        endDateTime: '2026-12-21T13:00',
      })
      expect(buildShiftPresetRange('2026-12-21T10:00', 'afternoon')).toEqual({
        startDateTime: '2026-12-21T13:00',
        endDateTime: '2026-12-21T18:00',
      })
      expect(buildShiftPresetRange('2026-12-21T10:00', 'night')).toEqual({
        startDateTime: '2026-12-21T18:00',
        endDateTime: '2026-12-22T09:00',
      })
    })
  })

  describe('matchesRoomNumber', () => {
    it('matches exact room labels without substring collision between 1 and 10/11', () => {
      expect(matchesRoomNumber('1호', '1')).toBe(true)
      expect(matchesRoomNumber('1호실', '1')).toBe(true)
      expect(matchesRoomNumber('10호', '1')).toBe(false)
      expect(matchesRoomNumber('11호', '1')).toBe(false)
      expect(matchesRoomNumber('특1호', '특1')).toBe(true)
      expect(matchesRoomNumber('특10호', '특1')).toBe(false)
    })
  })
})
