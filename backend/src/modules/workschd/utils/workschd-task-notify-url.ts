const LEADER_FACING = new Set(['JOIN_REQUEST', 'CHECKED_IN', 'CHECKED_OUT']);

export function workschdTaskNotifyPath(type: string, taskId: number): string {
  if (LEADER_FACING.has(type)) {
    return `/workschd/admin/tasks/mobile?taskId=${taskId}`;
  }
  return `/workschd/m/tasks?taskId=${taskId}`;
}

export function workschdTaskNotifyAbsoluteUrl(type: string, taskId: number, frontendUrl: string): string {
  const base = frontendUrl.replace(/\/$/, '');
  return `${base}${workschdTaskNotifyPath(type, taskId)}`;
}