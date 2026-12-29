export interface CalendarDay {
  date: Date
  dateKey: string
  isToday: boolean
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function startOfLocalDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function endOfLocalDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(23, 59, 59, 999)
  return x
}

export function taskOverlapsDay(
  task: { startDateTime: string; endDateTime: string },
  day: Date,
): boolean {
  const dayStart = startOfLocalDay(day).getTime()
  const dayEnd = endOfLocalDay(day).getTime()
  const taskStart = new Date(task.startDateTime).getTime()
  const taskEnd = new Date(task.endDateTime).getTime()
  return taskStart <= dayEnd && taskEnd >= dayStart
}

export function tasksOnDay<T extends { startDateTime: string; endDateTime: string }>(
  tasks: T[],
  day: Date,
): T[] {
  return tasks.filter((t) => taskOverlapsDay(t, day))
}

function makeCalendarDay(date: Date, todayKey: string): CalendarDay {
  const dateKey = formatDateKey(date)
  return { date: startOfLocalDay(date), dateKey, isToday: dateKey === todayKey }
}

export function mondayOfWeek(ref: Date = new Date()): Date {
  return daysOfCurrentWeek(ref)[0].date
}

export function addWeeks(monday: Date, delta: number): Date {
  const d = new Date(monday)
  d.setDate(d.getDate() + delta * 7)
  return startOfLocalDay(d)
}

export function sundayOfWeek(monday: Date): Date {
  const d = new Date(monday)
  d.setDate(monday.getDate() + 6)
  return startOfLocalDay(d)
}

export function isCurrentWeekMonday(monday: Date, ref: Date = new Date()): boolean {
  return formatDateKey(monday) === formatDateKey(mondayOfWeek(ref))
}

export function daysOfCurrentWeek(ref: Date = new Date()): CalendarDay[] {
  const todayKey = formatDateKey(ref)
  const d = startOfLocalDay(ref)
  const weekday = d.getDay()
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday
  const monday = new Date(d)
  monday.setDate(d.getDate() + mondayOffset)
  const days: CalendarDay[] = []
  for (let i = 0; i < 7; i++) {
    const date = new Date(monday)
    date.setDate(monday.getDate() + i)
    days.push(makeCalendarDay(date, todayKey))
  }
  return days
}

export function daysOfCurrentMonth(ref: Date = new Date()): CalendarDay[] {
  const todayKey = formatDateKey(ref)
  const year = ref.getFullYear()
  const month = ref.getMonth()
  const last = new Date(year, month + 1, 0).getDate()
  const days: CalendarDay[] = []
  for (let day = 1; day <= last; day++) {
    days.push(makeCalendarDay(new Date(year, month, day), todayKey))
  }
  return days
}

export function overlapsLocalToday(
  task: { startDateTime: string; endDateTime: string },
  ref: Date = new Date(),
): boolean {
  return taskOverlapsDay(task, ref)
}

export function isLaterThanToday(
  task: { startDateTime: string },
  ref: Date = new Date(),
): boolean {
  return startOfLocalDay(new Date(task.startDateTime)).getTime() > endOfLocalDay(ref).getTime()
}
