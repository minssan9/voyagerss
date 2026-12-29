import { kstYyyymmdd } from '../../notify/dart-officer/kst-date';

function kstInstant(y: number, m: number, d: number, h = 0, mi = 0, s = 0): Date {
  return new Date(
    `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:${String(s).padStart(2, '0')}+09:00`,
  );
}

/** KST calendar midnight for `from`'s KST date plus `addDays`. */
export function kstDayStart(from = new Date(), addDays = 0): Date {
  const ymd = kstYyyymmdd(from);
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(4, 6));
  const d = Number(ymd.slice(6, 8));
  const anchor = kstInstant(y, m, d);
  if (addDays === 0) return anchor;
  return new Date(anchor.getTime() + addDays * 86_400_000);
}

/** Agenda list window [today 00:00 KST, today + 8 days 00:00 KST). */
export function kstAgendaWindow(from = new Date()): { windowStart: Date; windowEnd: Date; todayStart: Date } {
  const todayStart = kstDayStart(from, 0);
  return {
    todayStart,
    windowStart: todayStart,
    windowEnd: kstDayStart(from, 8),
  };
}

export function taskOverlapsRange(
  startDateTime: Date,
  endDateTime: Date,
  rangeStart: Date,
  rangeEnd: Date,
): boolean {
  return startDateTime.getTime() < rangeEnd.getTime() && endDateTime.getTime() >= rangeStart.getTime();
}

/** ISO weekday Mon=1 … Sun=7 for `from`'s KST calendar date. */
export function kstIsoWeekday(from = new Date()): number {
  const ymd = kstYyyymmdd(from);
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(4, 6));
  const d = Number(ymd.slice(6, 8));
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return js === 0 ? 7 : js;
}

/** Settlement week [Monday 00:00 KST, next Monday 00:00 KST). */
export function kstWeekWindow(from = new Date()): { weekStart: Date; weekEnd: Date } {
  const daysFromMonday = kstIsoWeekday(from) - 1;
  const weekStart = kstDayStart(from, -daysFromMonday);
  const weekEnd = kstDayStart(from, -daysFromMonday + 7);
  return { weekStart, weekEnd };
}

export function formatKstYmd(d: Date): string {
  const ymd = kstYyyymmdd(d);
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

/** `undefined` = default week; `null` = invalid param. */
export function parseKstWeekParam(week?: string): Date | null | undefined {
  if (week == null || week === '') return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return null;
  const d = new Date(`${week}T12:00:00+09:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}