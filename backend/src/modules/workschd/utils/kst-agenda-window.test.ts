import { kstAgendaWindow, kstDayStart, taskOverlapsRange } from './kst-agenda-window';

describe('kstAgendaWindow', () => {
  it('uses KST midnight boundaries eight days apart', () => {
    const ref = new Date('2026-06-15T12:00:00Z');
    const { windowStart, windowEnd, todayStart } = kstAgendaWindow(ref);
    expect(todayStart.toISOString()).toBe(kstDayStart(ref, 0).toISOString());
    expect(windowEnd.getTime() - windowStart.getTime()).toBe(8 * 86_400_000);
  });

  it('detects range overlap', () => {
    const a = new Date('2026-01-01T00:00:00Z');
    const b = new Date('2026-01-02T00:00:00Z');
    const r0 = new Date('2025-12-31T00:00:00Z');
    const r1 = new Date('2026-01-01T12:00:00Z');
    expect(taskOverlapsRange(a, b, r0, r1)).toBe(true);
    expect(taskOverlapsRange(a, b, new Date('2026-01-02T00:00:01Z'), new Date('2026-01-03T00:00:00Z'))).toBe(
      false,
    );
  });
});