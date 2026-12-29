export function defaultLocalDateTime(hours: number, minutes: number): string {
  const d = new Date()
  d.setHours(hours, minutes, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hours)}:${pad(minutes)}`
}

export function endAfterStartRule(start?: string, end?: string): true | string {
  if (!start || !end) return true
  if (new Date(end).getTime() <= new Date(start).getTime()) {
    return 'endBeforeStart'
  }
  return true
}
